"""Future AGI observability: traceAI auto-instrumentation + manual agent/tool/guardrail spans.

If FI_API_KEY / FI_SECRET_KEY are not set, everything here becomes a no-op, so the
app still runs. Set the keys in .env and every chat turn shows up as one trace in
app.futureagi.com (Observe -> project FI_PROJECT_NAME).
"""
from __future__ import annotations

import json
import os
from contextlib import contextmanager
from typing import Any, Iterator, Optional

_tracer = None
_provider = None
STATUS = {"enabled": False, "reason": "FI_API_KEY / FI_SECRET_KEY not set", "project": None}


def _short(value: Any, limit: int = 4000) -> str:
    if not isinstance(value, str):
        try:
            value = json.dumps(value, ensure_ascii=False, default=str)
        except Exception:  # pragma: no cover
            value = str(value)
    return value if len(value) <= limit else value[:limit] + "...[truncated]"


def init_tracing() -> dict:
    """Register Future AGI tracer provider and instrument the LLM SDKs."""
    global _tracer, _provider
    if not (os.getenv("FI_API_KEY") and os.getenv("FI_SECRET_KEY")):
        return STATUS
    try:
        from fi_instrumentation import register
        from fi_instrumentation.fi_types import ProjectType

        project = os.getenv("FI_PROJECT_NAME", "careerpilot-agent")
        _provider = register(project_name=project, project_type=ProjectType.OBSERVE, verbose=False)
        try:
            from traceai_anthropic import AnthropicInstrumentor

            AnthropicInstrumentor().instrument(tracer_provider=_provider)
        except Exception as exc:  # pragma: no cover
            print("[tracing] anthropic instrumentor not active:", exc)
        try:
            from traceai_openai import OpenAIInstrumentor

            OpenAIInstrumentor().instrument(tracer_provider=_provider)
        except Exception as exc:  # pragma: no cover
            print("[tracing] openai instrumentor not active:", exc)
        _tracer = _provider.get_tracer("careerpilot")
        STATUS.update(enabled=True, reason="traceAI active", project=project)
    except Exception as exc:
        STATUS.update(enabled=False, reason="tracing could not start, see the server log")
        print("[tracing] init failed:", type(exc).__name__)
    return STATUS


def shutdown() -> None:
    if _provider is not None:
        try:
            _provider.shutdown()
        except Exception:
            pass


class _NoopSpan:
    def set_attribute(self, *_a, **_k):
        pass

    def set_output(self, *_a, **_k):
        pass


class _Span:
    def __init__(self, span):
        self._span = span

    def set_attribute(self, key: str, value: Any) -> None:
        self._span.set_attribute(key, value if isinstance(value, (str, int, float, bool)) else _short(value))

    def set_output(self, value: Any) -> None:
        self._span.set_attribute("output.value", _short(value))


@contextmanager
def span(name: str, kind: str = "CHAIN", input: Any = None, **attrs: Any) -> Iterator[Any]:
    """kind: AGENT | TOOL | LLM | CHAIN | GUARDRAIL | EVALUATOR (Future AGI span kinds)."""
    if _tracer is None:
        yield _NoopSpan()
        return
    attributes = {"gen_ai.span.kind": kind, "fi.span.kind": kind}
    if input is not None:
        attributes["input.value"] = _short(input)
    if kind == "TOOL":
        attributes["tool.name"] = name
    for k, v in attrs.items():
        attributes[k] = v if isinstance(v, (str, int, float, bool)) else _short(v)
    with _tracer.start_as_current_span(name, attributes=attributes) as s:
        yield _Span(s)


def current_trace_id() -> Optional[str]:
    if _tracer is None:
        return None
    try:
        from opentelemetry import trace

        ctx = trace.get_current_span().get_span_context()
        return format(ctx.trace_id, "032x") if ctx and ctx.trace_id else None
    except Exception:
        return None
