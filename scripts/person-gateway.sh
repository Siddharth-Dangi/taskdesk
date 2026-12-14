#!/usr/bin/env bash
# Sets up Taskdesk's command line and connector gateway for one person (Linux user td-<person>) on a server.
# Run as root; safe to run again (install-server.sh runs it for every user in /etc/taskdesk/kit.people):
#
#   sudo ./scripts/person-gateway.sh td-<person>
#
# The server's own user (taskdesk, the user taskdesk.service runs as) is accepted too: on a single-person server its
# agents use that user's gateway, and install-server.sh runs this for it once it has a gateway.json.
#
# 1. Settings from older layouts move to ~/.config/taskdesk (`taskdesk _migrate` as that user).
# 2. ~/.local/bin/taskdesk points to /opt/taskdesk/kit/bin/taskdesk.
# 3. Gateway: taskdesk-gateway@<user> on (once the person has a gateway.json, from export-to), then its /health is
#    checked.
set -euo pipefail

KIT=/opt/taskdesk/kit
SERVICE_USER=taskdesk # USER_NAME in install-server.sh
U="${1:-}"
ok() { printf '  \033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$1"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$1"; exit 1; }

[[ $U =~ ^td-[a-z0-9-]+$ || $U = "$SERVICE_USER" ]] || fail "Usage: $0 td-<person>"
[ "$(id -u)" = 0 ] || fail "Run it as root: sudo $0 $U"
H="$(getent passwd "$U" | cut -d: -f6)"
[ "$H" = "/home/$U" ] || fail "$U has no home /home/$U"
if [ "$U" = "$SERVICE_USER" ] && { [ -f /etc/systemd/system/taskdesk.service.d/multiplayer.conf ] || [ -f /srv/taskdesk/data/people.json ]; }; then
  # Several people: the service user reads every person's data, so it runs no connector code (#214).
  systemctl disable --now "taskdesk-gateway@$U" >/dev/null 2>&1 || true
  fail "$U gets no gateway on a server with several people"
fi
[ -x "$KIT/bin/taskdesk" ] || fail "no Taskdesk in $KIT: run scripts/install-server.sh first"
as_u() { sudo -u "$U" -H "$@"; }

echo "Taskdesk for $U"
out="$(as_u /usr/bin/node "$KIT/bin/taskdesk" _migrate 2>&1)" || fail "moving the old settings failed: $out"
[ -z "$out" ] || ok "$out"
as_u mkdir -p "$H/.local/bin"
as_u ln -sfn "$KIT/bin/taskdesk" "$H/.local/bin/taskdesk"
ok "$H/.local/bin/taskdesk → $KIT/bin/taskdesk"

# Port: gateway.env wins over gateway.json (as in the kit).
port="$( { sed -n 's/^TASKDESK_KIT_GATEWAY_PORT=\([0-9]*\).*/\1/p' "$H/.config/taskdesk/gateway.env" 2>/dev/null || true; } | tail -1)"
[ -n "$port" ] || port="$(jq -r '.port // empty' "$H/.config/taskdesk/gateway.json" 2>/dev/null || true)"
if [ -z "$port" ]; then
  warn "no gateway.json for $U yet: no gateway (set it up from the person's Mac with export-to --user $U)"
  exit 0
fi
[ -f /etc/systemd/system/taskdesk-gateway@.service ] || fail "taskdesk-gateway@.service is not installed: run scripts/install-server.sh"
systemctl enable "taskdesk-gateway@$U" >/dev/null 2>&1
if ! systemctl is-active -q "taskdesk-gateway@$U"; then
  # A gateway started by hand (before it had a unit) still holds the port: the unit retries every 3 s and takes over
  # once that one ends (at the latest with the next restart of taskdesk.service, whose agents started it).
  curl -fsS -o /dev/null "http://127.0.0.1:$port/health" 2>/dev/null \
    && warn "another process already serves 127.0.0.1:$port: taskdesk-gateway@$U takes over once it ends"
  systemctl start "taskdesk-gateway@$U"
fi
# The gateway listens on 127.0.0.1 at once (serveWhenReady in kit/lib/gateway.mjs); give it a few seconds to start.
for _ in $(seq 1 30); do curl -fsS -o /dev/null "http://127.0.0.1:$port/health" 2>/dev/null && break; sleep 0.5; done
curl -fsS -o /dev/null "http://127.0.0.1:$port/health" || fail "taskdesk-gateway@$U does not answer on $port: journalctl -u taskdesk-gateway@$U -n 30"
systemctl is-active -q "taskdesk-gateway@$U" \
  || warn "taskdesk-gateway@$U is not running yet (another process serves the port): journalctl -u taskdesk-gateway@$U -n 30"
ok "taskdesk-gateway@$U answers on 127.0.0.1:$port"
