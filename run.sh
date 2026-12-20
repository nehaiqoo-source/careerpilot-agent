#!/usr/bin/env bash
# One-command start: creates the venv on first run, installs deps, starts the server.
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -x .venv/bin/python ]; then
  echo "Creating virtualenv (.venv, Python 3.10+)..."
  if command -v uv >/dev/null 2>&1; then
    uv venv --python 3.12 .venv
    uv pip install --python .venv/bin/python -r requirements.txt
  else
    python3 -m venv .venv
    .venv/bin/pip install -q --upgrade pip
    .venv/bin/pip install -q -r requirements.txt
  fi
fi

[ -f .env ] || { cp .env.example .env; echo "Created .env from .env.example - add your API key there."; }

PORT="${PORT:-$(grep -E '^PORT=' .env | cut -d= -f2 || true)}"
PORT="${PORT:-8000}"
echo "CareerPilot running at http://127.0.0.1:${PORT}"
cd backend
exec ../.venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port "${PORT}"
