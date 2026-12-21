"""Agent tools. Every fact the agent states about jobs, salaries or the CV must come
from one of these functions, so the answers can be checked against them.

Design rule: tools are deterministic and return evidence (quotes, ids, sources),
the LLM only reasons and writes on top of that evidence.
"""
from __future__ import annotations

import json
import os
import re
import time
import uuid
from datetime import date
from typing import Any, Dict, List, Optional

import livejobs
from memory import DATA_DIR, Session

JOBS = json.loads((DATA_DIR / "jobs.json").read_text())["jobs"]
JOBS_BY_ID = {j["id"]: j for j in JOBS}
SALARY = json.loads((DATA_DIR / "salaries.json").read_text())
BANK = json.loads((DATA_DIR / "interview_bank.json").read_text())

# ---------------------------------------------------------------- skills taxonomy
SKILLS: Dict[str, List[str]] = {
    "python": ["python"], "java": ["java"], "javascript": ["javascript", "js", "es6"],
    "typescript": ["typescript"], "kotlin": ["kotlin"], "go": ["golang"], "c++": ["c\\+\\+", "cpp"],
    "sql": ["sql", "mysql", "t-sql"], "html": ["html", "html5"], "css": ["css", "css3", "scss"],
    "django": ["django", "django rest framework", "drf"], "flask": ["flask"], "fastapi": ["fastapi"],
    "spring boot": ["spring boot", "spring"], "node.js": ["node\\.js", "nodejs", "node"], "express": ["express", "express\\.js"],
    "react": ["react", "react\\.js", "reactjs"], "next.js": ["next\\.js", "nextjs"], "tailwind": ["tailwind"],
    "android": ["android"], "jetpack compose": ["jetpack compose", "compose"], "firebase": ["firebase"],
    "postgresql": ["postgresql", "postgres"], "mongodb": ["mongodb", "mongo"], "redis": ["redis"],
    "kafka": ["kafka"], "celery": ["celery"], "microservices": ["microservices", "microservice"],
    "rest api": ["rest api", "rest apis", "restful", "rest"], "graphql": ["graphql"],
    "docker": ["docker", "containerised", "containerized"], "kubernetes": ["kubernetes", "k8s"],
    "aws": ["aws", "amazon web services", "ec2", "s3", "lambda"], "gcp": ["gcp", "google cloud"], "azure": ["azure"],
    "terraform": ["terraform"], "linux": ["linux", "unix"], "bash": ["bash", "shell scripting"],
    "ci/cd": ["ci/cd", "ci", "github actions", "jenkins", "gitlab ci"], "git": ["git", "github"],
    "jenkins": ["jenkins"], "prometheus": ["prometheus"], "networking": ["networking", "tcp/ip", "dns"],
    "machine learning": ["machine learning", "ml"], "pytorch": ["pytorch"], "tensorflow": ["tensorflow"],
    "nlp": ["nlp", "natural language processing"], "llm": ["llm", "llms", "large language model", "gpt"],
    "rag": ["rag", "retrieval augmented generation"], "langchain": ["langchain"], "prompt engineering": ["prompt engineering"],
    "vector databases": ["vector database", "vector databases", "pinecone", "faiss", "chroma"],
    "mlops": ["mlops"], "evaluation": ["evals", "evaluation"], "statistics": ["statistics", "statistical"],
    "pandas": ["pandas"], "numpy": ["numpy"], "spark": ["spark", "pyspark"], "forecasting": ["forecasting"],
    "excel": ["excel", "vlookup", "pivot tables"], "power bi": ["power bi", "powerbi"], "tableau": ["tableau"],
    "data structures": ["data structures", "dsa", "algorithms"],
    "selenium": ["selenium"], "cypress": ["cypress"], "jest": ["jest"], "postman": ["postman"],
    "test automation": ["test automation", "automation testing", "automated tests"], "api testing": ["api testing"],
    "figma": ["figma"], "prototyping": ["prototyping", "prototype"], "ui design": ["ui design", "visual design"],
    "user research": ["user research", "user interviews", "usability testing"], "design systems": ["design system", "design systems"],
    "product management": ["product management", "product manager"], "roadmapping": ["roadmap", "roadmapping"],
    "a/b testing": ["a/b testing", "ab testing", "experimentation"], "jira": ["jira"],
    "requirements gathering": ["requirements gathering", "brd", "user stories"], "communication": ["communication", "stakeholder management"],
    "seo": ["seo"], "social media": ["social media"], "google ads": ["google ads", "adwords", "sem"],
    "content writing": ["content writing", "copywriting"], "analytics": ["google analytics", "analytics"], "canva": ["canva"],
    "recruitment": ["recruitment", "recruiting", "talent acquisition"], "onboarding": ["onboarding"],
    "hr operations": ["hr operations", "payroll", "hrms"], "troubleshooting": ["troubleshooting", "debugging"],
}
_SKILL_RX = {k: re.compile(r"(?<![a-z0-9])(" + "|".join(v) + r")(?![a-z0-9])", re.I) for k, v in SKILLS.items()}

ACTION_VERBS = {
    "built", "designed", "led", "reduced", "increased", "improved", "launched", "created", "developed", "automated",
    "migrated", "optimised", "optimized", "implemented", "shipped", "owned", "delivered", "containerised", "containerized",
    "wrote", "architected", "scaled", "cut", "grew", "mentored", "set", "drove", "analysed", "analyzed", "deployed",
    "integrated", "added", "added", "refactored", "redesigned", "established", "streamlined", "resolved",
}
WEAK_PHRASES = ["worked on", "helped", "responsible for", "involved in", "assisted", "participated in", "various", "etc"]
SENSITIVE_RX = {
    "date of birth / age": re.compile(r"\b(date of birth|d\.?o\.?b|age\s*[:\-]?\s*\d{2})\b", re.I),
    "gender": re.compile(r"\b(gender|sex)\s*[:\-]", re.I),
    "marital status": re.compile(r"\b(marital status|married|unmarried|single)\b", re.I),
    "religion / caste": re.compile(r"\b(religion|caste)\s*[:\-]", re.I),
    "photo": re.compile(r"\b(photo|photograph)\b", re.I),
}
MONTHS = {m: i + 1 for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}
DATE_RANGE_RX = re.compile(
    r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})\s*(?:-|–|—|to)\s*"
    r"(present|current|now|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4}))",
    re.I,
)


def find_skills(text: str) -> Dict[str, str]:
    """skill -> first line of text that mentions it (evidence)."""
    found: Dict[str, str] = {}
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    lines.sort(key=lambda l: bool(re.search(r"@\w|github\.com", l)))  # a contact line is the weakest proof, so look there last
    for skill, rx in _SKILL_RX.items():
        for line in lines:
            if rx.search(line):
                found[skill] = line[:160]
                break
    return found


def estimate_experience(text: str) -> Dict[str, Any]:
    today = date.today()
    spans = []
    for m in DATE_RANGE_RX.finditer(text):
        start = (int(m.group(2)), MONTHS[m.group(1)[:3].lower()])
        if m.group(3).lower() in ("present", "current", "now"):
            end = (today.year, today.month)
        else:
            end = (int(m.group(5)), MONTHS[m.group(4)[:3].lower()])
        if end >= start:
            spans.append((start, end, m.group(0)))
    months = set()
    for (sy, sm), (ey, em), _ in spans:
        y, mth = sy, sm
        while (y, mth) <= (ey, em):
            months.add((y, mth))
            mth += 1
            if mth > 12:
                y, mth = y + 1, 1
    yrs = round(len(months) / 12, 1)
    return {"years": yrs if spans else None, "evidence": [s[2] for s in spans],
            "method": "sum of non-overlapping date ranges found in the CV"}


def band_for(years: Optional[float]) -> int:
    if years is None or years < 2:
        return 0
    if years < 5:
        return 1
    if years < 9:
        return 2
    return 3


# ---------------------------------------------------------------- tool functions
def analyze_cv(s: Session) -> Dict[str, Any]:
    if not s.cv_text:
        return {"error": "No CV attached yet. Please attach it with the 📎 button in this chat, or paste its text."}
    text = s.cv_text
    lower = text.lower()
    skills = find_skills(text)
    exp = estimate_experience(text)
    bullets = [l.strip().lstrip("-•*·").strip() for l in text.splitlines() if l.strip() and l.strip()[0] in "-•*·"]
    bullets = [b for b in bullets if len(b.split()) >= 3]
    bullet_review = []
    for b in bullets:
        first = b.split()[0].lower().strip(",.") if b.split() else ""
        issues = []
        if not re.search(r"\d", b):
            issues.append("no measurable result (number, %, time, scale)")
        if first not in ACTION_VERBS:
            issues.append("does not start with a strong action verb")
        weak = [p for p in WEAK_PHRASES if p in b.lower()]
        if weak:
            issues.append("weak phrase: " + ", ".join(weak))
        bullet_review.append({"bullet": b, "issues": issues, "ok": not issues})
    sections = {sec: (sec in lower) for sec in ["summary", "experience", "skills", "education", "projects", "certifications"]}
    sensitive = [k for k, rx in SENSITIVE_RX.items() if rx.search(text)]
    contact = {
        "email": bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", text)),
        "phone": bool(re.search(r"\+?\d[\d\s-]{8,}\d", text)),
        "linkedin_or_github": bool(re.search(r"linkedin\.com|github\.com", lower)),
    }
    score = 100
    score -= 5 * sum(1 for b in bullet_review if not b["ok"])
    score -= 3 * sum(1 for v in sections.values() if not v)
    score -= 10 * len(sensitive)
    score -= 5 * sum(1 for v in contact.values() if not v)
    score = max(30, min(100, score))
    return {
        "cv_name": s.cv_name or "pasted CV",
        "skills_found": [{"skill": k, "evidence": v} for k, v in skills.items()],
        "experience": exp,
        "sections_present": sections,
        "contact": contact,
        "bullet_review": bullet_review,
        "sensitive_info_found": sensitive,
        "fairness_note": "Personal details like age, gender, marital status, religion or photo are not needed and can cause bias; recommend removing them.",
        "cv_health_score": score,
        "score_method": "rule-based: -5 per weak bullet, -3 per missing section, -10 per sensitive field, -5 per missing contact item",
    }


def update_profile(s: Session, **facts: Any) -> Dict[str, Any]:
    allowed = {"target_role", "preferred_locations", "years_experience", "expected_salary_lpa", "current_salary_lpa", "notice_period", "notes", "name"}
    changed = {k: v for k, v in facts.items() if k in allowed and v not in (None, "", [])}
    s.profile.update(changed)
    s.save()
    return {"saved": changed, "profile": s.profile}


# what people type -> other words job titles use for it
_ALSO = {"sde": ["software", "sde"], "swe": ["software"], "tester": ["qa", "test", "sdet"], "testing": ["qa", "test", "sdet"], "qa": ["qa", "test", "sdet", "quality"],
         "ml": ["machine learning", "ml"], "ai": ["ai", "machine learning"], "hr": ["hr", "human resources", "recruiter", "talent", "people"],
         "recruiter": ["recruiter", "talent"], "ui": ["ui", "designer", "design"], "ux": ["ux", "designer", "design"], "design": ["design", "designer"],
         "designer": ["designer", "design"], "analysts": ["analyst"], "accountant": ["accountant", "accounting", "accounts"], "accounts": ["accounts", "accounting", "accountant"],
         "support": ["support", "success"], "writer": ["writer", "content", "copywriter"], "content": ["content", "writer"], "fullstack": ["fullstack"], "devops": ["devops", "sre", "site reliability"]}
_FILLER = {"job", "jobs", "role", "roles", "for", "in", "at", "the", "and", "of", "with", "developer", "engineer", "engineers", "developers", "opening", "openings",
           "fresher", "freshers", "entry", "level", "remote", "india", "live", "real"}
_JUNIOR_RX = re.compile(r"\b(intern|internship|trainee|graduate|fresher|junior|entry.level|associate|apprentice)\b", re.I)
_SENIOR_RX = re.compile(r"\b(senior|sr\.?|staff|principal|lead|manager|director|head|vp|architect)\b", re.I)


def _years_text(job: Dict[str, Any]) -> str:
    lo, hi = job.get("exp_min"), job.get("exp_max")
    if lo is None:
        return "experience not stated"
    return f"{lo}-{hi} yrs" if hi is not None else f"{lo}+ yrs"


def _exp_fit(job: Dict[str, Any], years: Any) -> float:
    lo, hi = job.get("exp_min"), job.get("exp_max")
    if not isinstance(years, (int, float)) or lo is None:
        return 0.7 if lo is None else 1.0
    if years < lo:
        return max(0.0, 1 - (lo - years) / 3)
    return 0.6 if hi is not None and years > hi + 3 else 1.0


def _one_spelling(text: str) -> str:
    return re.sub(r"\bfull[ -]stack\b", "fullstack", text.replace("back-end", "backend").replace("back end", "backend").replace("front-end", "frontend").replace("front end", "frontend"))


def _search_live(query: str, location: str, remote_only: bool, cv_skills: set, years: Any) -> List[tuple]:
    low = _one_spelling((query or "").lower())
    fresher = bool(re.search(r"\b(fresher|freshers|entry.level|intern|internship)\b", low))
    named = {j["company"] for j in livejobs.JOBS if len(j["company"]) > 2 and _contains(low, j["company"].lower())}  # "jobs at Paytm"
    for c in named:
        low = low.replace(c.lower(), " ")
    q_skills = set(find_skills(low))
    words = {w for w in re.findall(r"[a-z0-9+#./-]+", low) if len(w) > 1 and w not in _FILLER}
    if not words and not named and re.search(r"developer|engineer", low):
        words = {"software"}
    more_than_skills = any(not find_skills(w) for w in words)
    loc = (location or "").lower().strip()
    remote_only = remote_only or loc == "remote"
    city = livejobs.city_name(loc).lower()
    if loc in ("remote", "any", "anywhere", "india", ""):
        loc = ""
    rows = []
    for j in livejobs.JOBS:
        if named and j["company"] not in named:
            continue
        if remote_only and not j["remote"]:
            continue
        in_city = not loc or (city or loc) in j["location"].lower()
        if not in_city and not j["remote"]:
            continue
        title = _one_spelling(j["title"].lower())
        req = set(j["required_skills"])
        in_title = sum(any(_contains(title, a) for a in _ALSO.get(w, [w])) for w in words)
        if (words or q_skills) and not in_title and (more_than_skills or not q_skills & req):
            continue  # "python backend" needs one of the words in the title; plain "python" may match the skills
        if fresher:
            if _SENIOR_RX.search(title) or (j["exp_min"] or 0) > 1:
                continue
        overlap = cv_skills & req
        fit = len(overlap) / len(req) if len(req) >= 2 else 0
        exp = _exp_fit(j, 0 if fresher else years)
        rank = 4 * in_title + 2 * len(q_skills & req) + (5 * fit if cv_skills else 0) + 3 * exp + (5 if loc and in_city else 0) \
            + (4 if fresher and (_JUNIOR_RX.search(title) or j["exp_min"] is not None) else 0) \
            + (3 if len(words) > 1 and in_title == len(words) else 0) \
            - (2.5 if not isinstance(years, (int, float)) and _SENIOR_RX.search(title) and not _SENIOR_RX.search(low) else 0)
        rows.append((rank, j["posted"] or "", j, overlap, fit))
    rows.sort(key=lambda r: (r[0], r[1]), reverse=True)
    return rows


def _one_company_twice(rows: List[tuple]) -> List[tuple]:
    """At most two jobs per company near the top, so one big employer doesn't fill the list."""
    seen: Dict[str, int] = {}
    first, rest = [], []
    for r in rows:
        c = r[2]["company"]
        seen[c] = seen.get(c, 0) + 1
        (first if seen[c] <= 2 else rest).append(r)
    return first + rest


def search_jobs(s: Session, query: str = "", location: str = "", remote_only: bool = False, limit: int = 8, page: int = 1) -> Dict[str, Any]:
    cv_skills = set(find_skills(s.cv_text).keys()) if s.cv_text else set()
    years = estimate_experience(s.cv_text)["years"] if s.cv_text else s.profile.get("years_experience")
    limit, page = max(1, min(int(limit or 8), 10)), max(1, int(page or 1))
    live = _one_company_twice(_search_live(query, location, remote_only, cv_skills, years))
    if live:
        shown = live[(page - 1) * limit: page * limit]
        jobs = [{
            "id": j["id"], "title": j["title"], "company": j["company"], "location": j["location"], "remote": j["remote"],
            "experience": _years_text(j), "salary_range_lpa": None, "salary_text": j["salary_text"] or "not listed by the company",
            "required_skills": j["required_skills"], "cv_skill_overlap": sorted(overlap), "skill_fit_pct": round(fit * 100) if cv_skills else None,
            "posted": j["posted"], "url": j["url"], "source": j["source"], "live": True,
        } for _, _, j, overlap, fit in shown]
        return {"query": query, "location": location, "count": len(jobs), "total_found": len(live), "page": page, "jobs": jobs,
                "list_updated": livejobs.STATUS["updated"],
                "note": "These are real openings. required_skills are skills named in the post. Only these listings exist for you: do not mention any job, company or salary not listed here. "
                        + ("Call again with the next page if the user wants more." if len(live) > page * limit else "There are no more pages.")}
    q_words = [w for w in re.findall(r"[a-z0-9+#./]+", (query or "").lower()) if len(w) > 1 and w not in {"job", "jobs", "role", "roles", "for", "in", "the", "and", "developer", "engineer"}]
    q_skills = set(find_skills(query or "").keys())
    loc = (location or "").lower().strip()
    results = []
    for j in JOBS:
        if remote_only and not j["remote"]:
            continue
        if loc and loc not in ("remote", "any", "anywhere") and loc not in j["location"].lower() and not j["remote"]:
            continue
        if loc == "remote" and not j["remote"]:
            continue
        hay = (j["title"] + " " + " ".join(j["required_skills"] + j["nice_to_have"]) + " " + j["description"]).lower()
        q_hit = sum(1 for w in q_words if w in hay) + 2 * len(q_skills & set(j["required_skills"] + j["nice_to_have"]))
        req = set(j["required_skills"])
        overlap = cv_skills & req
        skill_fit = len(overlap) / len(req) if req else 0
        exp_fit = _exp_fit(j, years)
        rank = (q_hit * 2 if q_words or q_skills else 0) + (skill_fit * 5 if cv_skills else 0) + exp_fit
        if (q_words or q_skills) and q_hit == 0:
            continue
        results.append((rank, {
            "id": j["id"], "title": j["title"], "company": j["company"], "location": j["location"],
            "remote": j["remote"], "experience": f"{j['exp_min']}-{j['exp_max']} yrs",
            "salary_range_lpa": j["salary_lpa"], "required_skills": j["required_skills"],
            "cv_skill_overlap": sorted(overlap), "skill_fit_pct": round(skill_fit * 100),
            "posted": j["posted"], "source": "CareerPilot demo job board (fictional companies)",
        }))
    results.sort(key=lambda x: -x[0])
    jobs = [r[1] for r in results[(page - 1) * limit: page * limit]]
    return {"query": query, "location": location, "count": len(jobs), "total_found": len(results), "page": page, "jobs": jobs,
            "note": ("No real opening matched, so these are demo listings from made-up companies. Tell the user that. " if livejobs.JOBS and jobs else "") + "Only these listings exist. Do not mention any job, company or salary not listed here."}


def _no_such_job(job_id: str) -> str:
    return (f"Job '{job_id}' is not in the list. It may be closed. Search again to see open jobs." if livejobs.JOBS
            else f"Job '{job_id}' not found. Valid ids: {', '.join(j['id'] for j in JOBS)}.")


def _job_or_jd(job_id: str = "", jd_text: str = "") -> Optional[Dict[str, Any]]:
    if job_id and job_id.upper() in JOBS_BY_ID:
        return JOBS_BY_ID[job_id.upper()]
    if jd_text:
        sk = list(find_skills(jd_text).keys())
        m = re.search(r"(\d+)\s*\+?\s*(?:-|to)?\s*(\d+)?\s*(?:years|yrs)", jd_text, re.I)
        lo = int(m.group(1)) if m else 0
        hi = int(m.group(2)) if m and m.group(2) else lo + 3
        return {"id": "CUSTOM-JD", "title": "Pasted job description", "company": "(from pasted JD)", "location": "-",
                "remote": False, "exp_min": lo, "exp_max": hi, "salary_lpa": None,
                "required_skills": sk[:8], "nice_to_have": sk[8:], "description": jd_text[:300]}
    return None


def match_cv_to_job(s: Session, job_id: str = "", jd_text: str = "") -> Dict[str, Any]:
    if not s.cv_text:
        return {"error": "No CV attached yet. Please attach it with the 📎 button in this chat, or paste its text."}
    job = _job_or_jd(job_id, jd_text)
    if not job:
        return {"error": _no_such_job(job_id) + " Or pass jd_text."}
    if job.get("live") and len(job["required_skills"]) < 2:
        return {"error": "This post names too few skills to score fairly. Compare it with the CV in words, without a score.",
                "job": {k: job.get(k) for k in ("id", "title", "company", "location", "url")}, "post_text": job["description"]}
    cv_sk = find_skills(s.cv_text)
    req = [{"skill": k, "in_cv": k in cv_sk, "evidence": cv_sk.get(k)} for k in job["required_skills"]]
    nice = [{"skill": k, "in_cv": k in cv_sk, "evidence": cv_sk.get(k)} for k in job.get("nice_to_have", [])]
    years = estimate_experience(s.cv_text)["years"]
    req_pct = sum(r["in_cv"] for r in req) / len(req) if req else 0
    nice_pct = sum(r["in_cv"] for r in nice) / len(nice) if nice else 0
    if years is None:
        exp_score, exp_note = 0.5, "could not find dated experience in CV"
    elif job["exp_min"] is None:
        exp_score, exp_note = 0.5, f"CV shows {years} yrs, the post doesn't say how many it wants"
    elif years < job["exp_min"]:
        exp_score, exp_note = max(0, 1 - (job["exp_min"] - years) / 3), f"{years} yrs vs required {job['exp_min']}+"
    else:
        exp_score, exp_note = 1.0, f"{years} yrs meets {_years_text(job)}"
    score = round(100 * (0.7 * req_pct + 0.15 * nice_pct + 0.15 * exp_score))
    verdict = "strong match" if score >= 75 else "possible match" if score >= 55 else "stretch"
    return {
        "call_it": f"{job['title']} ({job['id']})",  # how to name the job in the reply, id included
        "job": {k: job.get(k) for k in ("id", "title", "company", "location", "salary_lpa", "url")},
        **({"post_text": job["description"], "source": job["source"]} if job.get("live") else {}),
        "match_score": score, "verdict": verdict,
        "required_skills": req, "nice_to_have": nice,
        "missing_required": [r["skill"] for r in req if not r["in_cv"]],
        "experience": {"cv_years": years, "note": exp_note},
        "formula": "70% required skills + 15% nice-to-have + 15% experience fit",
        "fairness": "Scored only on skills and experience evidence. Name, age, gender, college name and photo are ignored.",
    }


_NUM_RX = re.compile(r"\d+(?:\.\d+)?")
_CAP_RX = re.compile(r"\b[A-Z][a-zA-Z0-9&]+(?:\s+[A-Z][a-zA-Z0-9&]+)*\b")


def check_cv_rewrite(s: Session, original: str, rewritten: str) -> Dict[str, Any]:
    """Self-check: did the rewrite add facts that are not in the original bullet or the CV?"""
    exp = estimate_experience(s.cv_text or "")["years"]
    source = (original or "") + "\n" + (s.cv_text or "") + (f"\nCV years of experience: {exp}" if exp is not None else "")
    norm = lambda n: n.replace(",", "").rstrip("0").rstrip(".") if "." in n else n.replace(",", "")
    src_nums = {norm(n) for n in re.findall(r"\d+(?:[.,]\d+)*", source)}
    body = re.sub(r"\b(?:JOB|REM|ACT)-\w+", " ", rewritten or "", flags=re.I)
    new_nums = [n for n in re.findall(r"\d+(?:[.,]\d+)*", body) if norm(n) not in src_nums]
    src_sk = set(find_skills(source).keys())
    new_sk = [k for k in find_skills(rewritten or "").keys() if k not in src_sk]
    src_lower = source.lower()
    new_names = [w for w in _CAP_RX.findall(rewritten or "") if w.lower() not in src_lower and len(w) > 2 and w.split()[0].lower() not in ACTION_VERBS]
    placeholders = re.findall(r"\[[^\]]+\]", rewritten or "")
    ok = not new_nums and not new_sk
    return {
        "ok": ok,
        "invented_numbers": new_nums,
        "invented_skills": new_sk,
        "new_proper_nouns_to_verify": new_names[:8],
        "placeholders_for_user": placeholders,
        "rule": "Never add numbers or skills the user did not provide. Use [placeholders] like [X%] and ask the user to fill them.",
    }


def _contains(hay: str, needle: str) -> bool:
    return re.search(r"(?<![a-z0-9])" + re.escape(needle) + r"(?![a-z0-9])", hay) is not None


def _find_role(role: str) -> Optional[str]:
    r = re.sub(r"\s*\(.*?\)", "", (role or "").lower()).strip()
    if not r:
        return None
    for name, row in SALARY["roles"].items():
        if r == name or r in row["aliases"]:
            return name
    for name, row in SALARY["roles"].items():
        if _contains(r, name) or any(_contains(r, a) for a in row["aliases"]):
            return name
    return None


def salary_benchmark(s: Session, role: str, location: str = "", years_experience: Optional[float] = None) -> Dict[str, Any]:
    name = _find_role(role)
    if not name:
        return {"found": False, "role_asked": role, "available_roles": list(SALARY["roles"].keys()),
                "instruction": "No data for this role. Say so plainly. Do NOT estimate a number."}
    if years_experience is None:
        years_experience = s.profile.get("years_experience")
    if years_experience is None and s.cv_text:
        years_experience = estimate_experience(s.cv_text)["years"]
    b = band_for(years_experience if isinstance(years_experience, (int, float)) else None)
    loc = (location or "").lower().strip()
    mult = SALARY["city_multiplier"].get(loc)
    loc_note = f"{location} multiplier {mult}" if mult else ("no city given, Bengaluru baseline used" if not loc else f"no data for '{location}', Bengaluru baseline used")
    mult = mult or 1.0
    row = SALARY["roles"][name]
    vals = {k: round(row[k][b] * mult, 1) for k in ("p25", "median", "p75")}
    out = {
        "found": True, "role": name, "location": location or "Bengaluru (baseline)",
        "experience_band": SALARY["bands"][b] + " yrs", "years_used": years_experience,
        "p25_lpa": vals["p25"], "median_lpa": vals["median"], "p75_lpa": vals["p75"],
        "currency": SALARY["currency"], "location_adjustment": loc_note,
        "source": SALARY["source"], "data_warning": "Illustrative demo benchmark, not survey data.",
    }
    related = [{"id": j["id"], "title": j["title"], "company": j["company"], "location": j["location"], "salary_range_lpa": j["salary_lpa"]}
               for j in JOBS if _find_role(j["title"]) == name][:3]
    out["listed_jobs_for_this_role"] = related
    exp = s.profile.get("expected_salary_lpa")
    if isinstance(exp, (int, float)):
        out["user_expectation_lpa"] = exp
        out["expectation_vs_market"] = "above p75" if exp > vals["p75"] else "below p25" if exp < vals["p25"] else "within p25-p75"
    return out


def get_interview_questions(s: Session, job_id: str = "", role: str = "", count: int = 5) -> Dict[str, Any]:
    job = JOBS_BY_ID.get((job_id or "").upper())
    skills = job["required_skills"] if job else list(find_skills(role or "").keys()) or list(find_skills(s.cv_text).keys())[:5]
    qs = []
    for sk in skills:
        for q in BANK["skills"].get(sk, [])[:1]:
            qs.append({"type": "technical", "skill": sk, "question": q})
    for q in BANK["behavioural"]:
        qs.append({"type": "behavioural", "skill": None, "question": q})
    qs = qs[: max(1, min(int(count or 5), 10))]
    s.interview = {"job_id": job["id"] if job else None, "questions": qs, "index": 0, "scores": []}
    s.save()
    return {"for": job["title"] + " @ " + job["company"] if job else (role or "your CV skills"), "questions": qs,
            "source": "CareerPilot interview bank, picked by the job's required skills"}


STAR = {
    "situation": ["when", "situation", "at my", "in my previous", "project", "during", "we had", "there was"],
    "task": ["my task", "i was responsible", "goal", "needed to", "had to", "my role", "objective"],
    "action": ["i built", "i wrote", "i designed", "i led", "i decided", "i added", "i created", "i implemented", "i talked", "i fixed", "i set up", "i "],
    "result": ["result", "reduced", "increased", "improved", "saved", "%", "outcome", "learned", "so that", "which led"],
}


def score_interview_answer(s: Session, question: str, answer: str) -> Dict[str, Any]:
    a = (answer or "").strip()
    low = a.lower()
    words = len(a.split())
    star = {k: any(p in low for p in v) for k, v in STAR.items()}
    has_numbers = bool(re.search(r"\d", a))
    i_count, we_count = len(re.findall(r"\bi\b", low)), len(re.findall(r"\bwe\b", low))
    fillers = [f for f in ["basically", "like,", "you know", "kind of", "sort of", "actually"] if f in low]
    structure = 1 + sum(star.values())
    specificity = min(5, 1 + (2 if has_numbers else 0) + (1 if words > 80 else 0) + (1 if any(k in low for k in ["because", "trade-off", "tradeoff", "decided"]) else 0))
    ownership = 5 if i_count >= max(2, we_count) else 3 if i_count else 2
    length = 5 if 80 <= words <= 250 else 3 if 40 <= words < 80 or 250 < words <= 350 else 1
    overall = round((structure + specificity + ownership + length) / 4, 1)
    result = {
        "question": question, "word_count": words, "star_elements": star,
        "scores_1_to_5": {"structure_STAR": structure, "specificity": specificity, "ownership": ownership, "length": length},
        "overall": overall, "filler_words": fillers,
        "missing": [k for k, v in star.items() if not v],
        "method": "rule-based rubric (STAR keywords, numbers, I-vs-we, length 80-250 words)",
    }
    if s.interview:
        s.interview.setdefault("scores", []).append({"question": question, "overall": overall})
        s.interview["index"] = s.interview.get("index", 0) + 1
        s.save()
    return result


def tidy(text: str) -> str:
    """Backstop for the style rules: the model still slips in long dashes and curly quotes."""
    text = re.sub(r"(?<=\d)\s*[–—]\s*(?=[₹\d])", "-", text or "")           # ranges: 2–4 -> 2-4
    text = re.sub(r"(?m)^(\s*)[–—]\s+", r"\1- ", text)                        # dash used as a bullet
    text = re.sub(r"[ \t]*[–—][ \t]*(?=\n|$)", "", text)
    text = re.sub(r"(?<=[.!?:,;])[ \t]*[–—][ \t]*", " ", text)
    text = re.sub(r"[ \t]*[–—][ \t]*", ", ", text)
    return text.translate(str.maketrans("“”‘’", "\"\"''"))


def propose_application(s: Session, job_id: str, cover_note: str) -> Dict[str, Any]:
    cover_note = tidy(cover_note)
    job = JOBS_BY_ID.get((job_id or "").upper())
    if not job:
        return {"error": _no_such_job(job_id)}
    if any(a["job_id"] == job["id"] for a in s.applications):
        return {"error": f"Already applied to {job['id']}."}
    job_facts = f"{job['id']} {job['title']} {job['company']} {job['location']} " + " ".join(job["required_skills"] + job["nice_to_have"])
    check = check_cv_rewrite(s, job_facts, cover_note)
    aid = "ACT-" + uuid.uuid4().hex[:6].upper()
    action = {"action_id": aid, "type": "submit_application", "job_id": job["id"], "job_title": job["title"],
              "company": job["company"], "url": job.get("url"), "cover_note": cover_note, "claim_check": check,
              "status": "awaiting_user_approval", "created": time.strftime("%Y-%m-%d %H:%M")}
    s.pending[aid] = action
    s.save()
    return {"status": "awaiting_user_approval", "action_id": aid,
            "message": "Nothing has been sent. The user must click Approve in the UI." + (
                " After that the app gives them the link to the company's own page, where they submit it themselves." if job.get("live") else ""),
            "claim_check": check}


def resolve_action(s: Session, action_id: str, approve: bool, edited_note: Optional[str] = None) -> Dict[str, Any]:
    act = s.pending.pop(action_id, None)
    if not act:
        return {"error": "No such pending action."}
    if approve:
        app = {"job_id": act["job_id"], "job_title": act["job_title"], "company": act["company"],
               "cover_note": edited_note or act["cover_note"], "status": "Ready to submit" if act.get("url") else "Applied", "url": act.get("url"),
               "applied_on": time.strftime("%Y-%m-%d"),
               "next_step": "Submit it on the job page, then follow up in 7 days" if act.get("url") else "Follow up in 7 days if no reply"}
        s.applications.append(app)
        act["status"] = "approved"
    else:
        act["status"] = "rejected"
    s.save()
    return act


def list_applications(s: Session) -> Dict[str, Any]:
    return {"applications": s.applications, "pending_approvals": list(s.pending.values())}


# ---------------------------------------------------------------- registry + schemas
def _obj(props: Dict[str, Any], required: List[str]) -> Dict[str, Any]:
    return {"type": "object", "properties": props, "required": required, "additionalProperties": False}


TOOL_SPECS = [
    ("analyze_cv", "Read and analyse the user's uploaded CV: skills with evidence lines, years of experience from dates, weak bullets, missing sections, sensitive personal info. Call this before giving any CV feedback.", _obj({}, [])),
    ("update_profile", "Save facts the USER explicitly told you (target role, locations, expected salary, notice period). Never save guesses.",
     _obj({"target_role": {"type": "string"}, "preferred_locations": {"type": "array", "items": {"type": "string"}},
           "years_experience": {"type": "number"}, "expected_salary_lpa": {"type": "number"}, "current_salary_lpa": {"type": "number"},
           "notice_period": {"type": "string"}, "notes": {"type": "string"}}, [])),
    ("search_jobs", "Search open jobs. Results are ranked by fit with the query, the user's experience and CV skills. Only jobs returned here exist. Use page=2, 3... when the user asks for more.",
     _obj({"query": {"type": "string", "description": "role, skills or company, e.g. 'python backend' or 'marketing Paytm'"}, "location": {"type": "string", "description": "city or 'remote'"},
           "remote_only": {"type": "boolean"}, "limit": {"type": "integer"}, "page": {"type": "integer"}}, [])),
    ("match_cv_to_job", "Score the CV against one job (by job_id) or a pasted job description (jd_text). Returns per-skill evidence and missing skills.",
     _obj({"job_id": {"type": "string"}, "jd_text": {"type": "string"}}, [])),
    ("check_cv_rewrite", "REQUIRED self-check before showing any rewritten CV bullet or cover note: flags numbers/skills not present in the original or CV.",
     _obj({"original": {"type": "string"}, "rewritten": {"type": "string"}}, ["original", "rewritten"])),
    ("salary_benchmark", "Salary range (p25/median/p75, INR LPA) for a role, city and experience. Returns found=false if no data: then say you don't know.",
     _obj({"role": {"type": "string"}, "location": {"type": "string"}, "years_experience": {"type": "number"}}, ["role"])),
    ("get_interview_questions", "Start a mock interview: questions for a job_id (uses its required skills) or a role.",
     _obj({"job_id": {"type": "string"}, "role": {"type": "string"}, "count": {"type": "integer"}}, [])),
    ("score_interview_answer", "Score the user's answer to an interview question with a STAR rubric. Use when the user answers a mock interview question.",
     _obj({"question": {"type": "string"}, "answer": {"type": "string"}}, ["question", "answer"])),
    ("propose_application", "Prepare a job application with a short cover note. It is NOT sent: the user must approve it in the UI (human-in-the-loop).",
     _obj({"job_id": {"type": "string"}, "cover_note": {"type": "string"}}, ["job_id", "cover_note"])),
    ("list_applications", "Show the user's application tracker and pending approvals.", _obj({}, [])),
]

FUNCS = {
    "analyze_cv": analyze_cv, "update_profile": update_profile, "search_jobs": search_jobs,
    "match_cv_to_job": match_cv_to_job, "check_cv_rewrite": check_cv_rewrite, "salary_benchmark": salary_benchmark,
    "get_interview_questions": get_interview_questions, "score_interview_answer": score_interview_answer,
    "propose_application": propose_application, "list_applications": list_applications,
}


def run_tool(s: Session, name: str, args: Dict[str, Any]) -> Dict[str, Any]:
    fn = FUNCS.get(name)
    if not fn:
        return {"error": f"unknown tool {name}"}
    try:
        return fn(s, **(args or {}))
    except TypeError as exc:
        return {"error": f"bad arguments for {name}: {exc}"}
    except Exception as exc:  # tools must never crash the agent
        return {"error": f"{name} failed: {exc}"}


def anthropic_tools() -> List[Dict[str, Any]]:
    return [{"name": n, "description": d, "input_schema": sch} for n, d, sch in TOOL_SPECS]


def openai_tools() -> List[Dict[str, Any]]:
    return [{"type": "function", "function": {"name": n, "description": d, "parameters": sch}} for n, d, sch in TOOL_SPECS]


livejobs.start(find_skills, JOBS_BY_ID)
