"""Real jobs in India, read from public job APIs that need no key.

Greenhouse, Lever and Ashby  companies publish their own openings through these APIs
Himalayas                    a job site whose public API covers remote jobs open to India

Nothing is scraped. Every job keeps the link to its original page. The list is loaded in
the background when the server starts, refreshed every REFRESH_HOURS, and kept in a cache
file so a restart doesn't begin empty.
"""
from __future__ import annotations

import hashlib
import html
import json
import logging
import os
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional

import httpx

from memory import SESSION_DIR

log = logging.getLogger("uvicorn.error")
CACHE = SESSION_DIR / "live_jobs.cache"
REFRESH_HOURS = 6
MAX_AGE_DAYS = 270  # companies leave old posts up; skip the stale ones
UA = {"User-Agent": "CareerPilot/1.0 (job search demo)"}

GREENHOUSE = {
    "okta": "Okta", "mongodb": "MongoDB", "zscaler": "Zscaler", "databricks": "Databricks", "stripe": "Stripe", "rubrik": "Rubrik",
    "inmobi": "InMobi", "razorpaysoftwareprivatelimited": "Razorpay", "hackerrank": "HackerRank", "gitlab": "GitLab", "glance": "Glance",
    "groww": "Groww", "elastic": "Elastic", "twilio": "Twilio", "sumologic": "Sumo Logic", "newrelic": "New Relic", "druva": "Druva",
    "airbnb": "Airbnb", "datadog": "Datadog", "coinbase": "Coinbase", "observeai": "Observe.AI", "figma": "Figma", "purestorage": "Pure Storage",
    "sigmoid": "Sigmoid", "point72": "Point72", "payoneer": "Payoneer", "zenoti": "Zenoti", "pubmatic": "PubMatic", "fivetran": "Fivetran",
    "roblox": "Roblox", "nasuni": "Nasuni", "netskope": "Netskope", "imc": "IMC Trading", "gomotive": "Motive", "toast": "Toast",
    "commvault": "Commvault", "harnessinc": "Harness", "worldquant": "WorldQuant", "singlestore": "SingleStore", "taboola": "Taboola",
    "turing": "Turing", "appsflyer": "AppsFlyer", "braze": "Braze", "yugabyte": "Yugabyte", "samsara": "Samsara", "fourkites": "FourKites",
    "project44": "project44", "mixpanel": "Mixpanel", "starburst": "Starburst",
}
LEVER = {
    "paytm": "Paytm", "meesho": "Meesho", "hevodata": "Hevo Data", "zeta": "Zeta", "jumpcloud": "JumpCloud", "mindtickle": "Mindtickle",
    "nium": "Nium", "cred": "CRED", "fampay": "FamPay", "thinkahead": "AHEAD", "veeva": "Veeva", "drivetrain": "Drivetrain",
    "saviynt": "Saviynt", "safe": "SAFE", "ion": "ION", "netomi": "Netomi", "shyftlabs": "ShyftLabs", "sonatype": "Sonatype",
}
ASHBY = {
    "sarvam": "Sarvam AI", "plane": "Plane", "openai": "OpenAI", "atlan": "Atlan", "airwallex": "Airwallex", "lyzr": "Lyzr", "ema": "Ema",
    "snowflake": "Snowflake", "elevenlabs": "ElevenLabs", "harvey": "Harvey", "anyscale": "Anyscale",
}
HIMALAYAS_QUERIES = ["developer", "python", "java", "react", "data", "qa", "devops", "design", "product manager", "marketing",
                     "sales", "customer support", "finance", "hr", "content writer", "operations"]

CITIES = {
    "Bengaluru": r"bengaluru|bangalore", "Mumbai": r"mumbai|bombay", "Pune": r"pune", "Hyderabad": r"hyderabad",
    "Gurugram": r"gurugram|gurgaon", "Noida": r"noida", "Delhi": r"delhi|\bncr\b", "Chennai": r"chennai", "Kolkata": r"kolkata|calcutta",
    "Ahmedabad": r"ahmedabad", "Jaipur": r"jaipur", "Kochi": r"kochi|cochin", "Coimbatore": r"coimbatore", "Indore": r"indore",
    "Chandigarh": r"chandigarh|mohali", "Lucknow": r"lucknow", "Bhubaneswar": r"bhubaneswar", "Thiruvananthapuram": r"thiruvananthapuram|trivandrum",
}
_CITY_RX = {c: re.compile(p, re.I) for c, p in CITIES.items()}
_INDIA_RX = re.compile(r"\bindia\b(?!na)|" + "|".join(CITIES.values()), re.I)
_YEARS_RX = re.compile(r"(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*(\d{1,2}))?\s*\+?\s*(?:years?|yrs?)(?=.{0,90}experience)", re.I | re.S)
# words that look like a skill but usually aren't one in a job post
_NOISE_RX = re.compile(r"\b(?:the|for|at) rest\b|\brest (?:of|assured)\b|american express|\bspring 20\d\d\b", re.I)


def city_name(text: str) -> str:
    """'bangalore' and 'Bengaluru, India' both become 'Bengaluru'. Empty when no known city is named."""
    return next((c for c, rx in _CITY_RX.items() if rx.search(text or "")), "")


def plain(markup: str) -> str:
    text = html.unescape(html.unescape(markup or ""))
    text = re.sub(r"<(?:/p|/li|/h\d|br)[^>]*>", "\n", text)
    text = re.sub(r"<[^>]+>", " ", text).replace("\xa0", " ")
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t]+", " ", text)).strip()


def _record(source: str, company: str, title: str, place: str, url: str, desc: str, posted: str,
            remote: bool, salary: Optional[str], find_skills: Callable[[str], Dict[str, str]]) -> Optional[Dict[str, Any]]:
    if not (title and url.startswith("https://")) or not _INDIA_RX.search(place):
        return None
    cities = [c for c, rx in _CITY_RX.items() if rx.search(place)]
    text = _NOISE_RX.sub(" ", title + "\n" + desc)
    years = _YEARS_RX.search(desc)
    lo = int(years.group(1)) if years else None
    hi = int(years.group(2)) if years and years.group(2) else None
    if lo is not None and (lo > 20 or (hi is not None and hi < lo)):
        lo = hi = None
    number = 100000 + int(hashlib.sha256(url.split("?")[0].encode()).hexdigest(), 16) % 900000
    return {
        "id": f"JOB-{number}", "title": title.strip(), "company": company.strip(), "location": ", ".join(cities) or "India",
        "remote": bool(remote or re.search(r"\bremote\b", place, re.I)), "exp_min": lo, "exp_max": hi, "salary_lpa": None,
        "salary_text": salary, "required_skills": list(find_skills(text))[:10], "nice_to_have": [], "description": desc[:1500],
        "posted": posted[:10], "url": url, "source": source, "live": True,
    }


def _get(client: httpx.Client, url: str, **params: Any) -> Any:
    r = client.get(url, params=params)
    r.raise_for_status()
    return r.json()


def _greenhouse(c: httpx.Client, slug: str, name: str, fs) -> List[Any]:
    data = _get(c, f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs", content="true")
    return [_record(f"{name} careers page (Greenhouse)", name, j["title"], (j.get("location") or {}).get("name") or "", j["absolute_url"],
                    plain(j.get("content", "")), j.get("first_published") or j.get("updated_at") or "", False, None, fs) for j in data["jobs"]]


def _lever(c: httpx.Client, slug: str, name: str, fs) -> List[Any]:
    out = []
    for j in _get(c, f"https://api.lever.co/v0/postings/{slug}", mode="json"):
        cat = j.get("categories") or {}
        place = " / ".join(cat.get("allLocations") or [cat.get("location") or ""]) + (" India" if j.get("country") == "IN" else "")
        desc = "\n".join([j.get("descriptionPlain") or ""] + [f"{x.get('text', '')}\n{plain(x.get('content', ''))}" for x in j.get("lists") or []])
        posted = datetime.fromtimestamp((j.get("createdAt") or 0) / 1000, timezone.utc).strftime("%Y-%m-%d") if j.get("createdAt") else ""
        out.append(_record(f"{name} careers page (Lever)", name, j["text"], place, j["hostedUrl"], desc.strip(), posted,
                           j.get("workplaceType") == "remote", None, fs))
    return out


def _ashby(c: httpx.Client, slug: str, name: str, fs) -> List[Any]:
    data = _get(c, f"https://api.ashbyhq.com/posting-api/job-board/{slug}")
    return [_record(f"{name} careers page (Ashby)", name, j["title"], " / ".join([j.get("location") or ""] + [x.get("location") or "" for x in j.get("secondaryLocations") or []]),
                    j["jobUrl"], j.get("descriptionPlain") or "", j.get("publishedAt") or "", j.get("workplaceType") == "Remote", None, fs)
            for j in data["jobs"] if j.get("isListed", True)]


def _himalayas(c: httpx.Client, query: str, _name: str, fs) -> List[Any]:
    out = []
    for page in (1, 2):
        rows = _get(c, "https://himalayas.app/jobs/api/search", q=query, country="IN", page=page)["jobs"]
        for j in rows:
            if "India" not in (j.get("locationRestrictions") or ["India"]):
                continue
            pay = None
            if j.get("minSalary") and j.get("maxSalary") and j.get("currency"):
                pay = f"{j['currency']} {j['minSalary']:,} to {j['maxSalary']:,} ({j.get('salaryPeriod') or 'period not given'})"
            posted = datetime.fromtimestamp(int(j.get("pubDate") or 0), timezone.utc).strftime("%Y-%m-%d") if j.get("pubDate") else ""
            out.append(_record("Himalayas job site", j.get("companyName") or "", j.get("title") or "", "India", j.get("guid") or "",
                               plain(j.get("description") or ""), posted, True, pay, fs))
        if len(rows) < 20:
            break
        time.sleep(0.5)
    return out


JOBS: List[Dict[str, Any]] = []
STATUS: Dict[str, Any] = {"count": 0, "companies": 0, "updated": None}


def enabled() -> bool:
    return os.getenv("LIVE_JOBS", "0").strip() == "1"


def fetch_all(find_skills, old: Optional[List[Dict[str, Any]]] = None) -> List[Dict[str, Any]]:
    """Reads every source. When a company's feed doesn't answer, its jobs from the old list are kept."""
    failed: List[str] = []
    work = [(_greenhouse, s, n) for s, n in GREENHOUSE.items()] + [(_lever, s, n) for s, n in LEVER.items()] + \
           [(_ashby, s, n) for s, n in ASHBY.items()]
    with httpx.Client(headers=UA, timeout=httpx.Timeout(25, connect=8), follow_redirects=True) as client:
        def run(task):
            fn, slug, name = task
            for attempt in (1, 2, 3):
                try:
                    return [j for j in fn(client, slug, name, find_skills) if j]
                except Exception as exc:  # one company failing must not stop the rest
                    error = type(exc).__name__
                    time.sleep(attempt)
            log.warning("live jobs: %s didn't answer (%s)", slug, error)
            failed.append(name or "Himalayas")
            return []
        with ThreadPoolExecutor(4) as pool:
            groups = list(pool.map(run, work))
        with ThreadPoolExecutor(2) as pool:  # one site, so go gently
            groups += list(pool.map(run, [(_himalayas, q, "") for q in HIMALAYAS_QUERIES]))
    groups.append([j for j in old or [] if j["company"] in failed or ("Himalayas" in failed and j["source"].startswith("Himalayas"))])
    seen, out = set(), []
    oldest = datetime.fromtimestamp(time.time() - MAX_AGE_DAYS * 86400, timezone.utc).strftime("%Y-%m-%d")
    for job in (j for g in groups for j in g):
        if job["posted"] and job["posted"] < oldest:
            continue
        key = (job["company"].lower(), job["title"].lower(), job["location"])
        if job["id"] in seen or key in seen:
            continue
        seen.update((job["id"], key))
        out.append(job)
    return out


def _publish(jobs: List[Dict[str, Any]], by_id: Dict[str, Any], when: float) -> None:
    by_id.update({j["id"]: j for j in jobs})  # closed jobs stay readable until a restart, so open chats don't break
    JOBS[:] = jobs
    STATUS.update(count=len(jobs), companies=len({j["company"] for j in jobs}), updated=datetime.fromtimestamp(when, timezone.utc).strftime("%Y-%m-%d %H:%M UTC"))


def start(find_skills, by_id: Dict[str, Any]) -> None:
    """Load the cache now and keep it fresh in the background. Does nothing unless LIVE_JOBS=1."""
    if not enabled():
        return
    age = float("inf")
    try:
        saved = json.loads(CACHE.read_text(encoding="utf-8"))
        _publish(saved["jobs"], by_id, saved["when"])
        age = time.time() - saved["when"]
    except (OSError, ValueError, KeyError):
        pass

    def loop():
        wait = max(0.0, REFRESH_HOURS * 3600 - age)
        while True:
            time.sleep(wait)
            wait = REFRESH_HOURS * 3600
            try:
                jobs = fetch_all(find_skills, list(JOBS))
                if len(jobs) < max(20, len(JOBS) // 2):  # a network problem: keep the list we have
                    log.warning("live jobs: only %d found, keeping the old list", len(jobs))
                    wait = 600
                    continue
                now = time.time()
                _publish(jobs, by_id, now)
                tmp = CACHE.with_suffix(".tmp")
                tmp.write_text(json.dumps({"when": now, "jobs": jobs}, ensure_ascii=False), encoding="utf-8")
                tmp.replace(CACHE)
                log.info("live jobs: %d loaded", len(jobs))
            except Exception as exc:
                log.warning("live jobs: refresh failed (%s)", type(exc).__name__)
                wait = 600

    threading.Thread(target=loop, daemon=True, name="live-jobs").start()
