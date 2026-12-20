"""CareerPilot API server. Run:  ./run.sh   (or: cd backend && ../.venv/bin/python -m uvicorn app:app --port 8000)"""
from __future__ import annotations

import io
import logging
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

from fastapi import FastAPI, File, Form, HTTPException, UploadFile  # noqa: E402
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402
from pydantic import BaseModel  # noqa: E402

import tracing  # noqa: E402

tracing.init_tracing()

import access  # noqa: E402
import agent  # noqa: E402
import guard  # noqa: E402
import livejobs  # noqa: E402
import tools as T  # noqa: E402
from memory import DATA_DIR, get_session, reset_session  # noqa: E402

app = FastAPI(title="CareerPilot - one AI agent for jobs, CVs, interviews and salary")
FRONTEND = ROOT / "frontend"
MAX_CV_BYTES = 3 * 1024 * 1024


class ChatIn(BaseModel):
    session_id: str | None = None
    message: str
    voice: bool = False


class ApproveIn(BaseModel):
    session_id: str
    action_id: str
    approve: bool
    cover_note: str | None = None


class CvTextIn(BaseModel):
    session_id: str
    text: str
    name: str | None = None


@app.on_event("shutdown")
def _shutdown() -> None:
    tracing.shutdown()


@app.get("/api/status")
def status():
    return {"llm": agent.provider_info(), "tracing": tracing.STATUS,
            "evals": {"engine": guard.eval_engine()},
            "live_jobs": livejobs.enabled(), "jobs_in_board": len(T.JOBS),
            "live": livejobs.STATUS}


@app.get("/api/session")
def session(session_id: str | None = None):
    return get_session(session_id).to_public()


@app.post("/api/session/reset")
def reset(body: dict):
    return reset_session(str(body.get("session_id", ""))).to_public()


@app.post("/api/chat")
def chat(body: ChatIn):
    text = (body.message or "").strip()
    if not text:
        raise HTTPException(400, "empty message")
    if len(text) > 8000:
        raise HTTPException(400, "message too long (max 8000 chars)")
    s = get_session(body.session_id)
    return StreamingResponse(agent.stream_turn(s, text, body.voice), media_type="application/x-ndjson",
                             headers={"X-Session-Id": s.id, "Cache-Control": "no-cache"})


def _set_cv(s, text: str, name: str):
    text = text.replace("\r\n", "\n").strip()
    if len(text) < 80:
        raise HTTPException(400, "That CV looks empty or too short (need at least 80 characters of text).")
    s.cv_text = text[:20000]
    s.cv_name = name
    s.history.clear()  # new CV -> fresh conversation context
    s.save()
    return s.to_public()


@app.post("/api/cv/upload")
async def upload_cv(session_id: str = Form(...), file: UploadFile = File(...)):
    s = get_session(session_id)
    raw = await file.read()
    if len(raw) > MAX_CV_BYTES:
        raise HTTPException(400, "File too large (max 3 MB).")
    name = file.filename or "cv"
    if name.lower().endswith(".pdf"):
        from pypdf import PdfReader

        try:
            text = "\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(raw)).pages)
        except Exception as exc:
            raise HTTPException(400, "I couldn't open that PDF. It may be damaged or password-protected. Try saving it again, or paste the CV text.")
        if len(text.strip()) < 80:
            raise HTTPException(400, "This PDF has no extractable text (scanned image?). Paste the CV text instead.")
    else:
        text = raw.decode("utf-8", errors="ignore")
    return _set_cv(s, text, name)


@app.post("/api/cv/text")
def cv_text(body: CvTextIn):
    return _set_cv(get_session(body.session_id), body.text, body.name or "pasted CV")


@app.post("/api/cv/sample")
def cv_sample(body: dict):
    s = get_session(str(body.get("session_id", "")))
    return _set_cv(s, (DATA_DIR / "sample_cv.txt").read_text(), "sample_cv.txt (Riya Sharma, fictional)")


@app.post("/api/approve")
def approve(body: ApproveIn):
    s = get_session(body.session_id)
    with tracing.span("human_approval", kind="CHAIN", input=body.model_dump()) as sp:
        res = T.resolve_action(s, body.action_id, body.approve, body.cover_note)
        sp.set_output(res)
    if "error" in res:
        raise HTTPException(404, res["error"])
    return {"action": res, "session": s.to_public()}


@app.get("/api/jobs")
def jobs():
    return {"jobs": T.JOBS}


@app.get("/")
def index():
    return FileResponse(FRONTEND / "index.html")


app.mount("/static", StaticFiles(directory=FRONTEND), name="static")


@app.middleware("http")
async def _no_cache(request, call_next):
    resp = await call_next(request)
    if request.url.path == "/" or request.url.path.startswith("/static"):
        resp.headers["Cache-Control"] = "no-cache"
    elif request.url.path.startswith("/api/"):
        resp.headers["Cache-Control"] = "no-store"  # personal data, never kept by a proxy
    return resp


@app.exception_handler(Exception)
async def _err(_req, exc):  # pragma: no cover
    logging.getLogger("uvicorn.error").error("request failed: %s", exc)
    return JSONResponse({"detail": "Something went wrong on the server. Try again."}, status_code=500)


access.install(app)  # last, so it runs before everything else
