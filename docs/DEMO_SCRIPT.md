# 3-minute demo script

Set an LLM key and the Future AGI keys in `.env` first, then `./run.sh`. Keep app.futureagi.com (Observe) open in a second tab.

| Time | Do | Say |
|---|---|---|
| 0:00 | Open **See her steps**, "Running on" (model live, Future AGI traces on) | "Job seekers juggle five tools, and chatbots invent CV numbers, jobs and salaries. CareerPilot is one agent that shows its evidence." |
| 0:15 | Attach your CV with 📎 in the chat and send (or click **Use a sample CV**); the review starts by itself | Point at skills with evidence lines, experience computed from dates, weak bullets. |
| 0:40 | **Fix a weak line** | "It rewrites but won't invent a metric. It leaves a [placeholder], and the check_cv_rewrite self-check runs first." Open the tool in the steps panel. |
| 1:00 | **Find jobs**, then **Check match** on JOB-101 | Asha gets starry eyes at the strong match. Ranked by CV fit; per-skill evidence, missing skills, the formula, fairness note. |
| 1:20 | Ask: *"How much does Google pay a fresher in Hyderabad?"* | The steps panel shows whether a draft was rejected and rewritten. The agent refuses to guess company pay and shows the labelled benchmark. |
| 1:45 | **Check salary**, then *"salary for an astronaut"* | Sourced p25/median/p75, then "I don't have data" for an unknown role. |
| 2:05 | **Mock interview**, paste a short STAR answer | Rubric score + coaching, next question. Asha looks supportive when the score is low. |
| 2:25 | **Apply to JOB-101** → edit the note → **Approve** | "Human-in-the-loop: nothing leaves without a click. The cover note is claim-checked." The tracker updates. |
| 2:40 | Switch to Future AGI Observe → open the latest trace | AGENT → LLM → TOOL → GUARDRAIL → EVALUATOR spans. Show `evals/results/latest.md` scores. |
| 2:55 | Close | "Real problem, works live, catches its own mistakes, real agent design." |
