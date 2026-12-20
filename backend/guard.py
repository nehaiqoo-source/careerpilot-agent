"""Anti-hallucination layer.

1. grounding_check(): deterministic. Every salary figure, percentage, number,
   job id and known company name in the agent's answer must appear in the evidence
   (tool outputs, the CV, or what the user said). Unsupported claims are flagged
   and the agent gets one chance to fix its answer.
2. faithfulness_eval(): Future AGI `ai-evaluation` faithfulness score of the final
   answer against the same evidence (local engine by default, Turing if configured).
"""
from __future__ import annotations

import json
import os
import re
from typing import Any, Dict, List

from tools import JOBS, JOBS_BY_ID

COMPANIES = sorted({j["company"] for j in JOBS}, key=len, reverse=True)
# Well-known employers the model may "remember": mentioning one without a tool result is flagged.
FAMOUS = ["Google", "Microsoft", "Amazon", "Meta", "Apple", "Netflix", "Flipkart", "Swiggy", "Zomato", "Paytm", "PhonePe",
          "Razorpay", "CRED", "Infosys", "TCS", "Wipro", "HCL", "Accenture", "Deloitte", "Cognizant", "Capgemini", "IBM",
          "Oracle", "Adobe", "Salesforce", "Uber", "Ola", "Myntra", "Meesho", "Zepto", "Byju's", "Unacademy", "Reliance", "Tata"]
_UNIT_NUM = re.compile(
    r"(?:₹|rs\.?|inr)\s*(\d+(?:[.,]\d+)?)|(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(?:lpa|lakh|lakhs|l\b|%)"
    r"|(\d+(?:\.\d+)?)\s*(?:lpa|lakh|lakhs|crore|%|k\b|ms\b|users|orders|merchants)",
    re.I,
)
_ANY_NUM = re.compile(r"(?<![\w.-])(\d{2,}(?:\.\d+)?|\d+\.\d+)(?![\w.])")
_JOB_ID = re.compile(r"\b(?:JOB|REM)-\d+\b", re.I)


def _norm(n: str) -> str:
    n = n.replace(",", "")
    try:
        f = float(n)
        return str(int(f)) if f == int(f) else str(round(f, 2))
    except ValueError:
        return n


def _join_thousands(t: str) -> str:
    """40,000 and 1,20,000 are one number each, not "40" and "000"."""
    return re.sub(r"(?<=\d),(?=\d{2,3}(?!\d))", "", t)


def _evidence_numbers(evidence: str) -> set:
    evidence = _join_thousands(evidence)
    return {_norm(x) for x in re.findall(r"\d+(?:[.,]\d+)?", evidence)}


# Scale constants the agent's own UI copy and rubrics use (score out of 100, 1-5 rubric, 80-250 words, 7-day follow-up).
_ALWAYS_OK = {"100", "80", "250"}
_SCALE_RX = re.compile(r"/\s*(?:100|5)\b|\bout of (?:100|5)\b|\b(?:25|50|75)(?:th)? percentile\b|\bp(?:25|50|75)\b", re.I)


def grounding_check(answer: str, evidence: str) -> Dict[str, Any]:
    ev_nums = _evidence_numbers(evidence) | _ALWAYS_OK
    answer = _SCALE_RX.sub(" ", _join_thousands(answer))
    ev_lower = evidence.lower()
    unsupported: List[str] = []
    checked = 0

    nums = set()
    for m in _UNIT_NUM.finditer(answer):
        for g in m.groups():
            if g:
                nums.add(_norm(g))
    for m in _ANY_NUM.finditer(answer):
        nums.add(_norm(m.group(1)))
    for n in sorted(nums):
        checked += 1
        if n not in ev_nums:
            unsupported.append(f"number '{n}' not found in any tool result, CV or user message")

    for jid in {m.group(0).upper() for m in _JOB_ID.finditer(answer)}:
        checked += 1
        if jid.lower() not in ev_lower and jid not in JOBS_BY_ID:
            unsupported.append(f"job id '{jid}' does not exist")
        elif jid.lower() not in ev_lower:
            unsupported.append(f"job id '{jid}' was not returned by a tool in this conversation")

    for c in COMPANIES + FAMOUS:
        if re.search(r"(?<![A-Za-z])" + re.escape(c) + r"(?![A-Za-z])", answer, re.I if c in COMPANIES else 0):
            checked += 1
            if c.lower() not in ev_lower:
                unsupported.append(f"company '{c}' mentioned without a tool result")

    return {"passed": not unsupported, "checked_claims": checked, "unsupported": unsupported,
            "method": "every number, job id and company in the answer must appear in tool outputs / CV / user text"}


# The hosted eval passes a half-supported answer at 0.5 (one true claim, one invented), which is too lenient here.
EVAL_PASS_MIN = 0.8


def eval_engine() -> str:
    """auto: Future AGI hosted evals (Turing) when FI keys exist, otherwise off in the UI.
    'local' forces the on-device heuristic (approximate, fine for prose, weak for tables)."""
    e = (os.getenv("FI_EVAL_ENGINE") or "auto").strip().lower()
    if e == "auto":
        return "turing" if os.getenv("FI_API_KEY") and os.getenv("FI_SECRET_KEY") else "off"
    return e


def faithfulness_eval(answer: str, evidence: str, question: str = "") -> Dict[str, Any]:
    engine = eval_engine()
    if engine == "off":
        return {"available": False, "engine": "off", "reason": "Add FI_API_KEY/FI_SECRET_KEY for Future AGI hosted evals (or set FI_EVAL_ENGINE=local)."}
    if not evidence.strip():
        return {"available": False, "engine": engine, "reason": "no evidence to compare against (chit-chat turn)"}
    import warnings

    from fi.evals import evaluate

    if engine == "turing":
        model = os.getenv("FI_EVAL_MODEL", "turing_flash")
        attempts = [(m, dict(engine="turing", model=model)) for m in ("context_adherence", "groundedness", "faithfulness")]
    else:
        attempts = [("faithfulness", dict(engine="local"))]
    last = "no metric ran"
    for metric, kw in attempts:
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                r = evaluate(metric, output=answer, context=evidence[-12000:], input=question or "career question", **kw)
            if getattr(r, "status", "completed") != "completed" or r.score is None:
                last = f"{metric}: {r.error or r.reason}"
                continue
            return {"available": True, "engine": engine, "metric": metric, "score": round(float(r.score), 2),
                    "passed": bool(r.passed) and float(r.score) >= EVAL_PASS_MIN, "reason": (r.reason or "")[:300],
                    "approximate": engine == "local"}
        except Exception as exc:
            last = f"{metric}: {exc}"
    return {"available": False, "engine": engine, "reason": f"eval unavailable ({last})"[:300]}


def _flatten(obj: Any, prefix: str = "") -> List[str]:
    """Turn tool JSON into 'key: value' sentences so text-overlap evals can read it."""
    out: List[str] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            out += _flatten(v, f"{prefix}{k} ".replace("_", " "))
    elif isinstance(obj, list):
        if obj and all(not isinstance(x, (dict, list)) for x in obj):
            out.append(f"{prefix}: {', '.join(str(x) for x in obj)}.")
        else:
            for x in obj:
                out += _flatten(x, prefix)
    elif obj not in (None, ""):
        out.append(f"{prefix.strip()}: {obj}.")
    return out


def build_evidence(tool_results: List[Dict[str, Any]], cv_text: str, user_texts: List[str]) -> str:
    parts = [json.dumps(t, ensure_ascii=False, default=str) for t in tool_results]
    for t in tool_results:
        parts.extend(_flatten(t.get("result", t)))
    if cv_text:
        parts.append("CV:\n" + cv_text)
    parts.extend("USER: " + u for u in user_texts)
    return "\n".join(parts)
