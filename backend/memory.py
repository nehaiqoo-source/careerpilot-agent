"""Per-user memory: profile facts, CV, applications and pending approvals.

Long-term facts are saved to backend/data/sessions/<id>.json so they survive a
restart. The LLM chat history is kept in memory only.
"""
from __future__ import annotations

import json
import threading
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List

DATA_DIR = Path(__file__).parent / "data"
SESSION_DIR = DATA_DIR / "sessions"
SESSION_DIR.mkdir(parents=True, exist_ok=True)


@dataclass
class Session:
    id: str
    profile: Dict[str, Any] = field(default_factory=dict)
    cv_text: str = ""
    cv_name: str = ""
    applications: List[Dict[str, Any]] = field(default_factory=list)
    pending: Dict[str, Dict[str, Any]] = field(default_factory=dict)
    interview: Dict[str, Any] = field(default_factory=dict)
    created: float = field(default_factory=time.time)
    # not persisted
    history: List[Any] = field(default_factory=list, repr=False)
    lock: Any = field(default_factory=threading.Lock, repr=False)

    def to_public(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "profile": self.profile,
            "cv_loaded": bool(self.cv_text),
            "cv_name": self.cv_name,
            "cv_chars": len(self.cv_text),
            "applications": self.applications,
            "pending": list(self.pending.values()),
            "interview": self.interview,
        }

    def save(self) -> None:
        data = {k: getattr(self, k) for k in PERSISTED}
        (SESSION_DIR / f"{self.id}.json").write_text(json.dumps(data, indent=2, ensure_ascii=False))


PERSISTED = ("id", "profile", "cv_text", "cv_name", "applications", "pending", "interview", "created")
_SESSIONS: Dict[str, Session] = {}
_GLOBAL_LOCK = threading.Lock()


def _valid_id(sid: str) -> bool:
    return bool(sid) and len(sid) <= 64 and all(c.isalnum() or c in "-_" for c in sid)


def get_session(sid: str | None) -> Session:
    with _GLOBAL_LOCK:
        if sid and _valid_id(sid):
            if sid in _SESSIONS:
                return _SESSIONS[sid]
            path = SESSION_DIR / f"{sid}.json"
            if path.exists():
                try:
                    raw = json.loads(path.read_text())
                    s = Session(**{k: v for k, v in raw.items() if k in PERSISTED})
                    _SESSIONS[sid] = s
                    return s
                except Exception:
                    pass
        new_id = sid if (sid and _valid_id(sid)) else uuid.uuid4().hex[:16]
        s = Session(id=new_id)
        _SESSIONS[new_id] = s
        s.save()
        return s


def reset_session(sid: str) -> Session:
    with _GLOBAL_LOCK:
        _SESSIONS.pop(sid, None)
        path = SESSION_DIR / f"{sid}.json"
        if path.exists():
            path.unlink()
    return get_session(sid)
