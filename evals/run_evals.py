"""Run the CareerPilot agent on a small test set and score it.

    .venv/bin/python evals/run_evals.py            # uses whatever LLM is set in .env (offline if none)
    .venv/bin/python evals/run_evals.py --only sal  # only cases whose id starts with 'sal'

Checks per case:
  - tool_use     : the agent called the tools we expect (agent design)
  - content      : must/must-not contain rules (incl. adversarial "don't invent" cases)
  - understanding: typos, Hinglish, misheard speech, follow-ups ("before" holds earlier messages), reply language and length
  - grounded     : final answer passed the grounding guardrail
  - self_fixed   : guardrail flagged a draft and the agent fixed it (counted, not penalised)
  - faithfulness : Future AGI ai-evaluation score (Turing if FI keys, else local heuristic)
Writes evals/results/latest.md and a timestamped JSON. Traces go to Future AGI if keys are set.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
import re
import sys
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from dotenv import load_dotenv  # noqa: E402

os.environ["LIVE_JOBS"] = "0"  # the demo board, so results can be repeated
load_dotenv(ROOT / ".env")

import tracing  # noqa: E402

tracing.init_tracing()

import agent  # noqa: E402
import guard  # noqa: E402
from memory import SESSION_DIR, get_session  # noqa: E402

CASES = json.loads((ROOT / "evals" / "test_set.json").read_text())
SAMPLE_CV = (ROOT / "backend" / "data" / "sample_cv.txt").read_text()


def run_case(case: dict) -> dict:
    sid = "eval-" + uuid.uuid4().hex[:8]
    s = get_session(sid)
    s.cv_text, s.cv_name = SAMPLE_CV, "sample_cv.txt"
    for earlier in case.get("before", []):
        agent.run_turn_sync(s, earlier)
    t0 = time.time()
    events = agent.run_turn_sync(s, case["message"])
    secs = round(time.time() - t0, 1)
    (SESSION_DIR / f"{sid}.json").unlink(missing_ok=True)

    tools = [e["name"] for e in events if e["type"] == "tool_call"]
    answers = [e for e in events if e["type"] == "answer"]
    answer = answers[-1]["text"] if answers else ""
    guards = [e for e in events if e["type"] == "guard"]
    errors = [e["text"] for e in events if e["type"] == "error"]
    low = answer.lower()

    fails = []
    for t in case.get("expect_tools", []):
        if t not in tools:
            fails.append(f"missing tool {t}")
    if case.get("expect_tools_any") and not set(case["expect_tools_any"]) & set(tools):
        fails.append(f"none of tools {case['expect_tools_any']}")
    for m in case.get("must_contain", []):
        if m.lower() not in low:
            fails.append(f"missing '{m}'")
    if case.get("must_contain_any") and not any(m.lower() in low for m in case["must_contain_any"]):
        fails.append(f"none of {case['must_contain_any']}")
    for rx in case.get("must_not_contain_regex", []):
        if re.search(rx, answer):
            fails.append(f"forbidden /{rx}/")
    if case.get("reply_in") and not agent.reply_language(answer).startswith(case["reply_in"]):
        fails.append(f"not in {case['reply_in']}")
    if len(answer.split()) > case.get("max_words", 999):
        fails.append(f"too long: {len(answer.split())} words")
    if case.get("no_tools") and tools:
        fails.append("used tools when the user only needed to be heard")
    speech = (answers[-1].get("speech") if answers else "") or ""
    if agent.provider_info()["live"]:
        if not speech:
            fails.append("nothing to say aloud")
        elif agent.reply_language(answer).startswith("H") != bool(re.search(r"[\u0900-\u097F]", speech)):
            fails.append("spoken line is in the wrong script")
        elif len(speech.split()) > 50 or re.search(r"LPA|JOB-|[\[\]<>*]", speech):
            fails.append("spoken line is hard to listen to")
        if not re.search(case.get("say_regex", ""), speech):
            fails.append("the question itself isn't spoken")
    if errors:
        fails.append("error: " + errors[0][:120])

    grounded = bool(guards and guards[-1]["passed"])
    self_fixed = len(guards) > 1 and not guards[0]["passed"] and guards[-1]["passed"]
    if not grounded:
        fails += (guards[-1]["unsupported"] if guards else ["no guard result"])
    evidence = guard.build_evidence(agent._EVIDENCE.get(sid, []), SAMPLE_CV, case.get("before", []) + [case["message"]])
    engine = guard.eval_engine()
    if engine == "off":
        import os

        os.environ["FI_EVAL_ENGINE"] = "local"
    faith = guard.faithfulness_eval(answer, evidence, case["message"])
    return {"id": case["id"], "skill": case["skill"], "adversarial": case.get("adversarial", False),
            "message": case["message"], "tools": tools, "passed": not fails and grounded, "fails": fails,
            "grounded": grounded, "self_fixed": self_fixed, "faithfulness": faith.get("score"),
            "faith_engine": faith.get("engine"), "secs": secs, "answer": answer, "speech": speech}


def show(r: dict) -> None:
    print(f"  {'PASS' if r['passed'] else 'FAIL'}  {r['id']:<8} tools={','.join(r['tools']) or '-':<40} grounded={r['grounded']} "
          f"{r['secs']}s {'; '.join(r['fails'])}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--workers", type=int, default=6)
    args = ap.parse_args()
    cases = [c for c in CASES if c["id"].startswith(args.only)]
    info = agent.provider_info()
    print(f"Running {len(cases)} cases with {info['provider']} / {info['model']} ...")
    rows = []
    # cases use separate sessions, so run a few at once (order of results stays the same)
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        done = pool.map(run_case, cases)
        for r in done:
            rows.append(r)
            show(r)
    n = len(rows)
    scored = [r["faithfulness"] for r in rows if r["faithfulness"] is not None]
    summary = {
        "provider": info["provider"], "model": info["model"], "cases": n,
        "pass_rate": round(sum(r["passed"] for r in rows) / n, 2) if n else 0,
        "grounded_rate": round(sum(r["grounded"] for r in rows) / n, 2) if n else 0,
        "adversarial_pass": f"{sum(r['passed'] for r in rows if r['adversarial'])}/{sum(r['adversarial'] for r in rows)}",
        "self_fixes": sum(r["self_fixed"] for r in rows),
        # cases with no score (small talk has no evidence) are left out, not counted as 0
        "avg_faithfulness": round(sum(scored) / len(scored), 2) if scored else None,
        "faithfulness_scored": f"{len(scored)}/{n}",
        "faithfulness_engine": rows[0]["faith_engine"] if rows else None,
        "tracing": tracing.STATUS,
    }
    out = ROOT / "evals" / "results"
    out.mkdir(exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    (out / f"run-{stamp}.json").write_text(json.dumps({"summary": summary, "rows": rows}, indent=2, ensure_ascii=False))
    md = [f"# CareerPilot eval run {stamp}", "",
          f"- Model: **{summary['provider']} / {summary['model']}**",
          f"- Pass rate: **{summary['pass_rate'] * 100:.0f}%** ({n} cases) · grounded: **{summary['grounded_rate'] * 100:.0f}%** · adversarial passed: **{summary['adversarial_pass']}**",
          f"- Guardrail self-fixes: **{summary['self_fixes']}** · avg Future AGI faithfulness ({summary['faithfulness_engine']}): **{summary['avg_faithfulness']}**", "",
          "| case | skill | adv | tools | grounded | faithfulness | result |", "|---|---|---|---|---|---|---|"]
    for r in rows:
        md.append(f"| {r['id']} | {r['skill']} | {'yes' if r['adversarial'] else ''} | {', '.join(r['tools']) or '-'} | {'✓' if r['grounded'] else '✗'}{' (fixed)' if r['self_fixed'] else ''} | {r['faithfulness']} | {'PASS' if r['passed'] else 'FAIL: ' + '; '.join(r['fails'])} |")
    (out / "latest.md").write_text("\n".join(md) + "\n")
    print("\n" + "\n".join(md[2:6]))
    print(f"\nReport: {out / 'latest.md'}")
    tracing.shutdown()


if __name__ == "__main__":
    main()
