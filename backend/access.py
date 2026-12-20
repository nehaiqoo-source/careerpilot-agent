"""Password page and chat limits for a public server.

Both are off until they are set in .env, so a local run needs no login.
APP_PASSWORD       one shared password for everyone who gets the link
CHAT_PER_HOUR      messages one person (one IP address) can send in an hour
CHAT_PER_DAY       messages the whole server answers in a day
ORIGIN_SECRET      shared with the Vercel frontend; only a request that carries it
                   may say which visitor it is for
Counters live in memory, so they start again when the server restarts.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import threading
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Deque, Dict
from urllib.parse import parse_qs

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse

COOKIE = "cp_login"
COOKIE_DAYS = 30
LOGIN_TRIES, LOGIN_WINDOW = 10, 900
LOGIN_HTML = Path(__file__).resolve().parent.parent / "frontend" / "login.html"


def _num(name: str) -> int:
    try:
        return max(0, int(os.getenv(name, "0") or 0))
    except ValueError:
        return 0


class Window:
    """Counts events per key inside a sliding time window."""

    def __init__(self, seconds: int):
        self.seconds = seconds
        self.hits: Dict[str, Deque[float]] = defaultdict(deque)

    def count(self, key: str, now: float) -> int:
        q = self.hits.get(key)
        while q and q[0] <= now - self.seconds:
            q.popleft()
        if not q:
            self.hits.pop(key, None)
            return 0
        return len(q)

    def add(self, key: str, now: float) -> None:
        if len(self.hits) > 5000:
            for k in list(self.hits):
                self.count(k, now)
        self.hits[key].append(now)


_hour, _day, _logins = Window(3600), Window(86400), Window(LOGIN_WINDOW)
_lock = threading.Lock()


def chat_refusal(ip: str, now: float | None = None) -> str | None:
    """Counts one chat message. Returns the reason when it is over a limit."""
    now = now or time.time()
    per_hour, per_day = _num("CHAT_PER_HOUR"), _num("CHAT_PER_DAY")
    with _lock:
        if per_hour and _hour.count(ip, now) >= per_hour:
            wait = max(1, round((_hour.hits[ip][0] + 3600 - now) / 60))
            return f"You've used your {per_hour} messages for this hour. Try again in {wait} min."
        if per_day and _day.count("all", now) >= per_day:
            return "This demo has used all its messages for today. Try again tomorrow."
        _hour.add(ip, now)
        _day.add("all", now)
    return None


def _sign(password: str, expires: str) -> str:
    key = hashlib.sha256(("careerpilot-login:" + password + os.getenv("OPENCODE_API_KEY", "")).encode()).digest()
    return hmac.new(key, expires.encode(), hashlib.sha256).hexdigest()


def _logged_in(request: Request, password: str) -> bool:
    expires, _, sig = request.cookies.get(COOKIE, "").partition(".")
    if not (expires.isascii() and expires.isdigit() and sig.isascii()):
        return False
    return int(expires) > time.time() and hmac.compare_digest(sig, _sign(password, expires))


def _login_page(error: str = "", status: int = 200) -> HTMLResponse:
    html = LOGIN_HTML.read_text(encoding="utf-8").replace("{{error}}", error)
    return HTMLResponse(html, status_code=status, headers={"Cache-Control": "no-store"})


async def _login(request: Request, password: str, ip: str):
    now = time.time()
    with _lock:
        blocked = _logins.count(ip, now) >= LOGIN_TRIES
    if blocked:
        return _login_page("Too many wrong tries. Wait 15 minutes and try again.", 429)
    if int(request.headers.get("content-length") or 0) > 2000:
        return _login_page("That password is wrong.", 400)
    given = parse_qs((await request.body()).decode("utf-8", "ignore")).get("password", [""])[0]
    if not hmac.compare_digest(given.strip().encode(), password.encode()):
        with _lock:
            _logins.add(ip, now)
        return _login_page("That password is wrong. Check it and try again.", 401)
    expires = str(int(now + COOKIE_DAYS * 86400))
    resp = RedirectResponse("/", status_code=303)
    resp.set_cookie(COOKIE, f"{expires}.{_sign(password, expires)}", max_age=COOKIE_DAYS * 86400,
                    httponly=True, samesite="lax", secure=request.url.scheme == "https")
    return resp


def visitor_ip(request: Request) -> str:
    secret = os.getenv("ORIGIN_SECRET", "").strip()
    sent = request.headers.get("x-origin-secret", "")
    real = request.headers.get("x-vercel-forwarded-for", "").split(",")[0].strip()
    if secret and real and hmac.compare_digest(sent.encode(), secret.encode()):
        return real
    return request.client.host if request.client else "?"


def install(app: FastAPI) -> None:
    @app.middleware("http")
    async def _gate(request: Request, call_next):
        path, ip = request.url.path, visitor_ip(request)
        password = os.getenv("APP_PASSWORD", "").strip()
        if password and not path.startswith("/static/"):
            if path == "/login" and request.method == "POST":
                return await _login(request, password, ip)
            if not _logged_in(request, password):
                if path.startswith("/api/"):
                    return JSONResponse({"detail": "Please log in again."}, status_code=401)
                return _login_page()
            if path == "/login":
                return RedirectResponse("/", status_code=303)
        if path == "/api/chat" and request.method == "POST":
            refusal = chat_refusal(ip)
            if refusal:
                return JSONResponse({"detail": refusal}, status_code=429)
        return await call_next(request)
