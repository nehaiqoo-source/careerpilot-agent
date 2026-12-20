# CareerPilot: one AI agent for jobs, CVs, interviews and salary

**Future AGI Hacks · Track 03, Hiring and people**

Job seekers in India use five tools for one job hunt: a CV checker, job boards, interview prep, salary sites and a spreadsheet of applications. Generic chatbots also make things up. They write CV bullets with numbers you never achieved, list "openings" that don't exist, and guess salaries with confidence.

CareerPilot is **one agent** that handles all of it and **shows its evidence for every claim**:

| | What it does | How it avoids hallucinating |
|---|---|---|
| 📄 CV | Finds skills (with the CV line that proves each one), computes experience from dates, flags weak bullets and personal details that invite bias | Rule-based analysis; rewrites go through `check_cv_rewrite`, which blocks new numbers or skills and uses `[X%]` placeholders instead |
| 🔎 Jobs | Searches the board, ranks by CV fit, scores a CV against any job or pasted JD | Every skill match quotes its evidence; the formula is shown; only jobs a tool returned can be mentioned |
| 🎤 Interview | Mock interview from the job's required skills, one question at a time, STAR-rubric scoring | Rubric scores are deterministic; the LLM only coaches on top of them |
| 💰 Salary | p25 / median / p75 by role, city and experience | The data source is always shown; unknown role → "I don't have data", never a guess |
| ✅ Apply | Drafts the application + cover note | **Human-in-the-loop:** nothing is sent until the user clicks Approve; the cover note is claim-checked first |

### Meet Asha

The agent has a face and a voice. **Asha** is an AI career guide, drawn as an original full-body anime-style SVG (`frontend/avatar.js`). Her pose and expression follow what the agent is really doing: thinking, using a tool, answering, or concerned when the guardrail rejects a draft. Press **Talk to Asha** for a hands-free conversation: she listens, answers aloud, then listens again (`frontend/voice.js`, English, Hinglish or Hindi). Voice input uses the browser's speech recognition, so use Chrome, Edge or Safari; in Chrome the audio is processed by Google's speech service. Applications still need a click: a misheard word can never send one. Her persona is in the system prompt; she always says she is an AI, and her personality never overrides the grounding rules.

Her face also reacts to the chat (`frontend/asha-live.js`): starry eyes for a strong match, a supportive look after a weak interview answer, a sad one when you say you were rejected. Fixed rules choose the reaction from the tool results first and your words second, in English, Hinglish and Hindi, with no extra model call. After bad news she stops joking. Her eyes move first, then her head turns and her shoulders follow, while her hair, earrings and scarf swing a little behind. She nods while she listens and looks toward the chat when it scrolls. With reduced motion switched on, only her expressions change. You can also tap her face or pull her cheek; that is only for fun, and it never interrupts her while she listens, thinks or speaks. `node evals/reactions.test.cjs` runs the 105 phrases used to test the rules.

Each answer comes with a short line made for listening: one to three easy sentences with the main point, while the details stay on screen. For Hinglish that line is written in Devanagari, so a Hindi voice says it properly. The fact check covers the spoken line too. If it fails, she reads the checked answer. The slider icon next to **Voice on** lets you pick her Hindi and English voice and her speed, and hear each one. Voices marked online (the Hindi default in Chrome is one) sound more natural, but the browser sends the words she speaks to Google or Microsoft. Pick a voice without that mark to keep speech on your device. `node evals/voice.test.cjs` tests the voice choice, the words speech recognition often gets wrong ("see we" for CV) and how numbers are read out.

### Answers you can see

Match scores, salary ranges, job lists, CV scores and interview marks are drawn as cards under the answer (`frontend/ui.js`). Each card is built from the tool result, so the model's text can't change a number on it. The fonts are Chillax and Ranade from [Fontshare](https://www.fontshare.com), loaded from its API; offline, the page uses system fonts.

## Quick start (2 minutes)

```bash
git clone https://github.com/nehaiqoo-source/careerpilot-agent.git && cd careerpilot-agent
./run.sh
```

Open http://127.0.0.1:8000. The first run creates `.venv` (Python 3.12 via `uv`, or your `python3` ≥ 3.10) and `.env`.

**Go live: add one key to `.env` and restart `./run.sh`.**

```ini
# OpenCode key: DeepSeek V4.1 Flash 1214 (OPENCODE_PLAN=go bills a Go subscription, =credits bills the balance)
LLM_PROVIDER=opencode
OPENCODE_API_KEY=...
OPENCODE_PLAN=go
LLM_MODEL=deepseek-v4.1-flash

# or Claude directly (default model claude-opus-5-5)
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...

# or any OpenAI-compatible API: OpenAI / Groq / Gemini / OpenRouter
LLM_PROVIDER=openai
OPENAI_API_KEY=...
LLM_MODEL=gpt-4o-mini
# OPENAI_BASE_URL=https://api.groq.com/openai/v1         (LLM_MODEL=llama-3.3-70b-versatile)
# OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/   (LLM_MODEL=gemini-2.0-flash)

# Future AGI tracing + hosted evals (bonus)
FI_API_KEY=...
FI_SECRET_KEY=...
```

With no key, the app runs in **offline demo mode**: a rule-based planner calls the same tools and guardrails, so you can try the UI end to end. Open **See her steps** and look under "Running on" to see which mode is on. Attach a CV with 📎 in the chat (PDF or TXT; drag and drop or pasting the text also works).

## What the evals changed

Running the test set on the real model (DeepSeek V4.1 Flash) found problems the offline planner never showed:

- **Guardrail bug:** `40,000 orders` in the CV was read as `40`, so a correct CV review was marked unverified (case `cv-01`). Numbers with thousands separators, including Indian style `1,20,000`, are now one number.
- **Missing job id:** some match answers left out the job id (case `jobs-02`). A prompt rule alone didn't fix it, so the match tool now returns the job's name with its id. The case then passed 8 out of 8 repeats.
- **Half-true answers passed:** a test answer with one correct salary and one invented Google offer scored 0.5 on Future AGI's `context_adherence`, and 0.5 counted as a pass. The app now needs at least 0.8 to show a pass.
- **A wrong test:** `sal-03` failed an honest "I can't tell you what Google pays". It now fails only on an actual Google figure, or if the agent doesn't say it lacks the data.
- **Advice the data doesn't support:** asked about pay in Pune (case `sal-01`), the agent added that "anything above 15 needs a strong CV". The number check missed it because 15 appears in a job listing, but Future AGI scored the answer 0.5. The prompt now rules out cut-offs of its own.
- **CV faults in answer to bad news:** told about a third rejection, the agent listed weak CV lines (case `und-08`). It now answers the feeling first, then offers one small step.

Ten of the 21 cases check understanding: typos, chat Hinglish, misheard speech, follow-ups like "and same in mumbai?", two requests in one message, corrections and mood.

Model answers vary between runs, so repeat the evals before relying on one score.

## Put it on a server

On an Ubuntu or Debian VPS, clone the repo and run:

```bash
sudo bash deploy/setup.sh
```

The script asks for the API keys, then starts the app behind Caddy with HTTPS. Anyone with the link can use it, up to 30 messages an hour per person and 300 a day in total. Set `APP_PASSWORD` in `.env` if you want a login page. You don't need to buy a domain: it uses a free `sslip.io` address made from the server's IP. It stops without changing anything if another program already uses port 80 or 443. To update, run `git pull` and the script again.

### Frontend on Vercel, backend on the server

The live demo runs at https://careerpilot-asha.vercel.app. Vercel serves the files in `frontend/` and passes `/api` calls to the server (`frontend/vercel.json`), so the browser sees one address and the keys stay on the server. Both sides share an `ORIGIN_SECRET`, which lets the server trust the visitor address Vercel sends and count the message limit per person. To update the frontend, run `vercel deploy --prod` inside `frontend/`.

## Architecture

```
Browser (vanilla JS)                     FastAPI backend
┌──────────────┐  NDJSON stream   ┌───────────────────────────────────────────────┐
│ CV · memory  │ ───────────────► │ agent.py  plan → tool calls → answer          │
│ chat         │                  │   ├─ DeepSeek via OpenCode / Claude / OpenAI  │
│ live trace   │ ◄─────────────── │   └─ offline rule-based planner               │
│ approvals    │                  │ tools.py  10 deterministic tools (evidence)   │
└──────────────┘                  │ guard.py  grounding guardrail → self-fix      │
                                  │           + Future AGI faithfulness eval      │
                                  │ memory.py profile, CV, tracker, approvals     │
                                  │ tracing.py traceAI → Future AGI Observe       │
                                  └───────────────────────────────────────────────┘
```

**Agent design (tools, memory, planning, human approval)**
- **Tools:** `analyze_cv`, `update_profile`, `search_jobs`, `match_cv_to_job`, `check_cv_rewrite`, `salary_benchmark`, `get_interview_questions`, `score_interview_answer`, `propose_application`, `list_applications`
- **Memory:** profile facts the user states (target role, city, expected salary), CV, interview progress and applications are saved per session (`backend/data/sessions/`).
- **Planning:** the model picks and chains tools itself (for example search → match → propose). The UI shows every step live.
- **Human approval:** `propose_application` only creates a pending action. The user edits the cover note and approves or rejects it in the UI.

## How the agent avoids hallucinating

CareerPilot separates **facts** from **writing**. Every fact (jobs, companies, salary figures, skills, years of experience, scores) comes from deterministic tools that return their evidence: the CV line, job id, formula or data source. The LLM only plans and writes on top of that. After each answer a **grounding guardrail** (`backend/guard.py`) checks every number, job id and company name in the reply against the tool outputs, the CV and the user's own messages. A widely known employer mentioned without data (for example "Google pays 45 LPA") is flagged too. If anything is unsupported, the draft is rejected and the agent must **rewrite it using only verified data**. The UI shows the rejected draft and the self-correction. CV rewrites and cover notes pass `check_cv_rewrite`, which blocks invented metrics and skills and inserts `[placeholders]` for the user to fill. Unknown salaries or roles get a plain "I don't have data". Applications never leave without a human click. Finally, each answer is scored with **Future AGI `ai-evaluation`** (faithfulness or context adherence) and traced end to end with **traceAI**.

## Future AGI: tracing and evals

| Bonus requirement | Where |
|---|---|
| Trace of one full run, step by step | `backend/tracing.py`: traceAI auto-instruments the Anthropic/OpenAI SDK; manual spans for `AGENT` turn → `TOOL` calls → `GUARDRAIL` → `EVALUATOR`. Open app.futureagi.com → Observe → project `careerpilot-agent`. The trace id is also shown in the UI trace panel. |
| Evals on a small test set, with scores | `evals/test_set.json` (21 cases: 4 adversarial, 10 on understanding) + `evals/run_evals.py` → `evals/results/latest.md` |
| One thing fixed because a trace/eval showed it was wrong | See *Fix log* below |

```bash
.venv/bin/python evals/run_evals.py          # whole set
.venv/bin/python evals/run_evals.py --only sal
```

Eval engine (`FI_EVAL_ENGINE`): `auto` uses Future AGI hosted evals (Turing) when FI keys are set; `local` uses the offline heuristic (approximate, weak on tables); `off` disables it.

### Fix log (found by traces/evals during the build)
1. **"Salary for astronaut" returned a backend-engineer salary.** A smoke run (now eval case `sal-02`) showed the planner falling back to the role from the CV. Now an explicit role the dataset doesn't know returns `found=false`, and the agent says it has no data.
2. **Guardrail false positives.** Traces showed rubric constants ("score out of 100", "80-250 words") and job ids flagged as invented numbers. Scale constants and ids are now whitelisted, and the job's own facts are part of the claim-check evidence.
3. **Hallucinated employer.** A mocked run answered "...Google also hires" after a job search. The guardrail only knew the board's companies, so a list of well-known employers was added; that draft is now rejected and rewritten.
4. **CV parser counted empty lines as bullets**, which pulled the CV score down to 25/100. Found in the `analyze_cv` tool output in the trace and fixed.

## Project layout

```
backend/   app.py (API) · agent.py (loop) · tools.py · livejobs.py (real openings) · guard.py · memory.py · tracing.py
backend/data/  jobs.json · salaries.json · interview_bank.json · sample_cv.txt
frontend/  index.html · avatar.js (Asha) · asha-live.js (her reactions) · ui.js (cards) · voice.js · app.js · styles.css   (no build step)
evals/     test_set.json · run_evals.py · reactions.test.cjs · voice.test.cjs · results/
docs/      DEMO_SCRIPT.md
```

## Data honesty

- `jobs.json` uses **fictional companies** as a demo job board. Set `LIVE_JOBS=1` to search real openings in India instead. They come from public job APIs that need no key: Greenhouse, Lever and Ashby (companies publish their own openings there) and the Himalayas job site. The list refreshes every 6 hours, each job links to its original page, and the user submits the application there. The live demo runs this way; the evals use the demo board so their results can be repeated.
- `salaries.json` is an **illustrative benchmark**, not survey data. The agent always shows this label. Replace it with a real dataset before production use.
- `sample_cv.txt` is a fictional person.

## Configuration reference

| Var | Default | Meaning |
|---|---|---|
| `LLM_PROVIDER` | auto | `anthropic`, `openai` or empty (auto-detect from keys; offline if none) |
| `LLM_MODEL` | `claude-opus-5-5` / `gpt-4o-mini` | model id |
| `LLM_EFFORT` | `medium` | Claude effort (`low`/`medium`/`high`); set empty for models without effort support |
| `LLM_FALLBACK_MODEL` | `claude-opus-4-8` | retried once if Claude declines a request |
| `OPENAI_BASE_URL` | – | for Groq, Gemini, OpenRouter, etc. |
| `FI_API_KEY`, `FI_SECRET_KEY` | – | Future AGI tracing + hosted evals |
| `FI_PROJECT_NAME` | `careerpilot-agent` | Observe project name |
| `FI_EVAL_ENGINE` | `auto` | `auto` / `turing` / `local` / `off` |
| `LIVE_JOBS` | `0` | `1` searches real openings in India from public job APIs |
| `PORT` | `8000` | server port |
| `APP_PASSWORD` | empty | asks visitors for this password; empty means no login |
| `CHAT_PER_HOUR` | empty | messages per IP address per hour; empty means no limit |
| `CHAT_PER_DAY` | empty | messages per day for the whole server; empty means no limit |
