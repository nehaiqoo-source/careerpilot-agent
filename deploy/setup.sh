#!/usr/bin/env bash
# Puts CareerPilot on an Ubuntu or Debian VPS with HTTPS. Run it again to update.
#   sudo bash deploy/setup.sh                        free address made from the server's IP
#   sudo DOMAIN=app.example.com bash deploy/setup.sh your own address
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
NAME=careerpilot
SITE="$APP_DIR/deploy/Caddyfile"
ENV_FILE="$APP_DIR/.env"
say() { printf '\n%s\n' "$*"; }
die() { printf '\nStopped: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "run this with sudo."
command -v apt-get >/dev/null || die "this script needs Ubuntu or Debian."
case "$APP_DIR" in
  *[[:space:]]*) die "the folder path has a space in it. Move the app to a path without spaces." ;;
esac

# Another web server here may be running your other sites, so never replace it.
OTHER="$(ss -Hltnp '( sport = :80 or sport = :443 )' | grep -v '"caddy"' || true)"
if [ -n "$OTHER" ]; then
  echo "$OTHER"
  die "another program already uses port 80 or 443. Nothing was changed."
fi

say "Installing system packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq python3 python3-venv curl ca-certificates gnupg >/dev/null
python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))' || die "Python 3.10 or newer is needed (Ubuntu 22.04 or later)."
if ! command -v caddy >/dev/null; then
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q
  apt-get install -yq caddy >/dev/null
fi

if [ -z "${DOMAIN:-}" ] && [ -f "$SITE" ]; then
  DOMAIN="$(awk '$2 == "{" {print $1; exit}' "$SITE")"   # keep the address from last time
fi
if [ -z "${DOMAIN:-}" ]; then
  IP="$(curl -4fsS --max-time 10 https://api.ipify.org)" || die "couldn't find this server's IP address."
  DOMAIN="$NAME.${IP//./-}.sslip.io"
fi
[[ "$DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || die "that DOMAIN doesn't look right: $DOMAIN"

say "Installing the app"
id "$NAME" >/dev/null 2>&1 || useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$NAME"
[ -x "$APP_DIR/.venv/bin/pip" ] || python3 -m venv "$APP_DIR/.venv"
"$APP_DIR/.venv/bin/pip" install -q --upgrade pip
"$APP_DIR/.venv/bin/pip" install -q -r "$APP_DIR/requirements.txt"

get() { { grep -E "^$1=" "$ENV_FILE" || true; } | tail -1 | cut -d= -f2- | sed 's/[[:space:]]*#.*//; s/[[:space:]]*$//'; }
put() { # name value: replaces the line without the value appearing in the process list
  local tmp; tmp="$(mktemp)"
  { grep -vE "^$1=" "$ENV_FILE" || true; printf '%s=%s\n' "$1" "$2"; } > "$tmp"
  cat "$tmp" > "$ENV_FILE"; rm -f "$tmp"
}
ask() { # name question required
  local v; v="$(get "$1")"
  [ -z "$v" ] || return 0
  if ! { : </dev/tty; } 2>/dev/null; then MISSING=yes; return 0; fi   # no terminal to ask in
  while :; do
    read -rsp "$2: " v </dev/tty; echo
    v="${v//[[:space:]]/}"
    if [[ "$v" == *[\#\'\"\\\$]* ]]; then echo "Please leave out # ' \" \\ and \$."; continue; fi
    [ -n "$v" ] || [ "$3" != yes ] || { echo "This one is needed."; continue; }
    break
  done
  put "$1" "$v"
}

umask 077
MISSING=no
NEW=no; [ -f "$ENV_FILE" ] || { cp "$APP_DIR/.env.example" "$ENV_FILE"; NEW=yes; }
say "Keys (what you paste stays hidden and is saved only in $ENV_FILE)"
ask OPENCODE_API_KEY "OpenCode API key" yes
ask FI_API_KEY "Future AGI API key (Enter to skip)" no
ask FI_SECRET_KEY "Future AGI secret key (Enter to skip)" no
[ -n "$(get CHAT_PER_HOUR)" ] || put CHAT_PER_HOUR 30
[ -n "$(get CHAT_PER_DAY)" ] || put CHAT_PER_DAY 300
if [ "$NEW" = yes ]; then
  PORT=8000
  while ss -Hltn "sport = :$PORT" | grep -q .; do PORT=$((PORT + 1)); done
  put PORT "$PORT"
fi
PORT="$(get PORT)"; PORT="${PORT:-8000}"
umask 022
mkdir -p "$APP_DIR/backend/data/sessions"
chown -R "$NAME:$NAME" "$APP_DIR/backend/data/sessions"
chmod 700 "$APP_DIR/backend/data/sessions"
chown "root:$NAME" "$ENV_FILE"; chmod 640 "$ENV_FILE"

cat > "/etc/systemd/system/$NAME.service" <<UNIT
[Unit]
Description=CareerPilot
After=network-online.target
Wants=network-online.target

[Service]
User=$NAME
WorkingDirectory=$APP_DIR/backend
Environment=HOME=/tmp PYTHONDONTWRITEBYTECODE=1
ExecStart=$APP_DIR/.venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port $PORT
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
# The app sees only its own folder, even when that folder is inside /root or /home.
ProtectHome=tmpfs
BindReadOnlyPaths=$APP_DIR
BindPaths=$APP_DIR/backend/data/sessions

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable -q "$NAME"
systemctl restart "$NAME"

say "Setting up HTTPS for $DOMAIN"
MAIN=/etc/caddy/Caddyfile
touch "$MAIN"
OLD_SITE="$(cat "$SITE" 2>/dev/null || true)"; OLD_MAIN="$(cat "$MAIN")"
cat > "$SITE" <<CADDY
$DOMAIN {
	request_body {
		max_size 4MB
	}
	reverse_proxy 127.0.0.1:$PORT {
		flush_interval -1
	}
}
CADDY
# Add an import line only when the main Caddyfile doesn't pick this folder up already.
caddy adapt --config "$MAIN" --adapter caddyfile 2>/dev/null | grep -qF "\"$DOMAIN\"" || printf '\nimport %s\n' "$SITE" >> "$MAIN"
if ! caddy validate --config "$MAIN" --adapter caddyfile >/dev/null 2>&1; then
  printf '%s\n' "$OLD_MAIN" > "$MAIN"
  if [ -n "$OLD_SITE" ]; then printf '%s\n' "$OLD_SITE" > "$SITE"; else rm -f "$SITE"; fi
  die "Caddy didn't accept the new site, so its old config is back. Your other sites were not touched."
fi
systemctl enable -q caddy
systemctl reload-or-restart caddy
if command -v ufw >/dev/null && ufw status | grep -q '^Status: active'; then
  ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
fi

say "Checking"
for _ in $(seq 30); do curl -fsS -o /dev/null "http://127.0.0.1:$PORT/" 2>/dev/null && break; sleep 1; done
curl -fsS -o /dev/null "http://127.0.0.1:$PORT/" || die "the app didn't start. See: journalctl -u $NAME -n 50"
for _ in $(seq 30); do
  if curl -fsS -o /dev/null --max-time 5 "https://$DOMAIN/" 2>/dev/null; then
    say "CareerPilot is live at https://$DOMAIN"
    [ "$MISSING" = no ] || echo "Some keys are still missing. Run this again in a terminal to add them."
    exit 0
  fi
  sleep 2
done
die "the app runs, but https://$DOMAIN doesn't open yet. Open ports 80 and 443 in your VPS company's firewall, then run this again. Details: journalctl -u caddy -n 50"
