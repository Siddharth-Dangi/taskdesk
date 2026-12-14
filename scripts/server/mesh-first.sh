#!/usr/bin/env bash
# Puts a Taskdesk server on its own Taskdesk network (docs/mesh.md, no Tailscale account) and makes its first person.
# bootstrap.sh runs it after install-server.sh; run it alone (as root) to finish a server by hand or to repeat a step:
#
#   sudo ./scripts/server/mesh-first.sh             # set up the network, the first person, print an invite link
#   sudo TASKDESK_MESH_HOST=mesh.example.com ./scripts/server/mesh-first.sh   # your own name instead of <ip>.sslip.io
#   sudo ./scripts/server/mesh-first.sh --dry-run   # show what it would do
#
# Safe to run again. What it does, each step skipped when already done:
#  1. scripts/server/mesh.sh: Headscale on 443/tcp + 3478/udp with a Let's Encrypt certificate for TASKDESK_MESH_HOST
#     (default <public IPv4 with dashes>.sslip.io), the server's own node, `sudo taskdesk-join`.
#  2. The first person (admin): scripts/add-person.sh <id> --admin (their devices sign in as <id>@taskdesk.invalid). The id is
#     TASKDESK_OWNER_ID (default "admin"), the name TASKDESK_OWNER_NAME (default "Admin"; the welcome tour asks for
#     yours). A server that already has people.json keeps it.
#  3. install-server.sh again with TASKDESK_MULTIPLAYER=1 (the service may now write the person's home) and a restart.
#  4. The base hardening (scripts/server/harden.sh) unless WITH_HARDEN=0. It keeps root's SSH key
#     login (key only, no passwords) when root has an authorized key, else it leaves SSH as it is and says so.
#  5. /etc/taskdesk/motd (shown at every SSH login, with a fresh invite link until the first device is connected) and an invite
#     link with a QR code for a computer: paste it into the desktop app's start page. 30 minutes, one device; a new
#     one any time with `sudo taskdesk-join`. A phone gets its own code on that computer (Settings › Environments › Taskdesk network
#     › Add a phone).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
# shellcheck source-path=SCRIPTDIR source=lib.sh
. "$HERE/lib.sh"
parse_dry "$@"
set -- "${ARGS[@]+"${ARGS[@]}"}"
case "${1:-}" in
  "") ;;
  -h | --help) sed -n '2,21p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) die "unknown option $1 (--dry-run)" ;;
esac
need_root

ETC=/etc/taskdesk
MOTD=$ETC/motd
PEOPLE=/srv/taskdesk/data/people.json
DEPLOY_DIR="${TASKDESK_DEPLOY_DIR:-$ROOT}"
SETTINGS=$ETC/mesh.conf
OWNER_ID="$(keep_setting "$SETTINGS" TASKDESK_OWNER_ID admin)"
OWNER_NAME="${TASKDESK_OWNER_NAME:-Admin}"
printf '%s' "$OWNER_ID" | grep -Eq '^[a-z][a-z0-9-]{0,23}$' || die "TASKDESK_OWNER_ID must be lower-case letters, digits and -, starting with a letter: $OWNER_ID"

motd() {  # motd <line>...: what an SSH login shows (update-motd.d/90-taskdesk prints the file).
  if dry; then printf '    would write %s: %s\n' "$MOTD" "$*"; return 0; fi
  install -d -m 0700 "$ETC"
  printf '%s\n' "$@" >"$MOTD"
  chmod 0644 "$MOTD"
}

# A setup without SSH: each step goes to the person's setup page too (lib.sh setup_step; nothing without a claim).
setup_fail_trap

step "1. The Taskdesk network"
setup_step network "Headscale, the network's own relay and its certificate"
margs=()
dry && margs+=(--dry-run)
MESH_OUT="$(mktemp)"
rc=0
"$HERE/mesh.sh" "${margs[@]+"${margs[@]}"}" 2>&1 | tee "$MESH_OUT" | sed 's/^/  /' || rc=${PIPESTATUS[0]}
if [ "$rc" != 0 ]; then
  why="$(grep '✗' "$MESH_OUT" | tail -1 | sed 's/.*✗[^ ]* //' || true)"
  rm -f "$MESH_OUT"
  die "${why:-mesh.sh failed (see above)}"
fi
rm -f "$MESH_OUT"
setup_done

step "2. You, the first person"
setup_step person "You as the first person, the server's admin"
NEED_INSTALL=0
if [ -f "$PEOPLE" ] && [ "$(jq '[.people[]?] | length' "$PEOPLE" 2>/dev/null || echo 0)" != 0 ]; then
  ADMIN="$(jq -r '[.people[]? | select(.admin == true)][0].id // empty' "$PEOPLE")"
  ok "people.json has people already (admin: ${ADMIN:-none})"
  [ -n "$ADMIN" ] && OWNER_ID="$ADMIN"
else
  args=("$OWNER_ID" --admin --name "$OWNER_NAME")
  dry && args+=(--dry-run)
  rc=0
  "$ROOT/scripts/add-person.sh" "${args[@]}" 2>&1 | sed '/^Next/,$d' | sed 's/^/  /' || rc=${PIPESTATUS[0]}
  [ "$rc" = 0 ] || die "add-person.sh failed (see above)"
  ok "$OWNER_ID is the first person (admin)"
  NEED_INSTALL=1
fi

step "3. Taskdesk for several people"
DROPIN=/etc/systemd/system/taskdesk.service.d/multiplayer.conf
if [ "$NEED_INSTALL" = 1 ] || [ ! -f "$DROPIN" ] || ! grep -q "/home/td-$OWNER_ID" "$DROPIN" 2>/dev/null; then
  if dry; then
    printf '    would run: TASKDESK_MULTIPLAYER=1 TASKDESK_DEPLOY_TRUNK=1 %s/scripts/install-server.sh\n' "$ROOT"
  else
    rc=0
    TASKDESK_MULTIPLAYER=1 TASKDESK_DEPLOY_TRUNK=1 WITH_HARDEN=0 "$ROOT/scripts/install-server.sh" 2>&1 \
      | sed '/^Left for you/,$d' | sed 's/^/  /' || rc=${PIPESTATUS[0]}
    [ "$rc" = 0 ] || die "install-server.sh failed (see above)"
  fi
  systemd_up && run systemctl restart taskdesk && ok "taskdesk restarted"
else
  ok "the service already serves $OWNER_ID"
fi
setup_done

if [ "${WITH_HARDEN:-1}" = 1 ]; then
  step "4. Hardening"
  setup_step harden "Firewall, automatic security updates, SSH with keys only"
  hargs=()
  dry && hargs+=(--dry-run)
  rc=0
  "$HERE/harden.sh" "${hargs[@]+"${hargs[@]}"}" 2>&1 | sed 's/^/  /' || rc=${PIPESTATUS[0]}
  if [ "$rc" = 0 ]; then setup_done; else warn "harden.sh failed (see above); Taskdesk works anyway"; setup_done "harden.sh failed; Taskdesk works anyway"; fi
elif [ "${TASKDESK_SETUP_HARDENED:-0}" = 1 ]; then
  setup_report step harden "done" "Set up with the install"
else
  setup_report step harden "done" "Turned off (WITH_HARDEN=0)"
fi

CONTROL="$(sed -n 's/^TASKDESK_MESH_CONTROL=//p' "$ETC/env" 2>/dev/null | tail -1)"
if [ -f /etc/ssh/sshd_config.d/10-taskdesk.conf ]; then
  SSH_NOTE="keys only (no passwords)"
else
  SSH_NOTE="as before: no SSH key for root, so passwords still work (add a key to /root/.ssh/authorized_keys, then sudo $DEPLOY_DIR/scripts/server/harden.sh)"
fi
motd "Taskdesk is on its own Taskdesk network (${CONTROL:-not set up}), nothing else of it is public." \
  "  Open it:  the desktop app on a computer (https://github.com/taskdeskdev/taskdesk/releases/tag/desktop), with an invite link:" \
  "            sudo taskdesk-join   (one computer, 30 minutes; for $OWNER_ID, the admin)" \
  "  Phone:    after that, on the computer: Settings › Environments › Taskdesk network › Add a phone, and scan that code" \
  "  SSH:      $SSH_NOTE" \
  "  Update:   sudo $DEPLOY_DIR/scripts/update-server.sh" \
  "  Check:    sudo /srv/taskdesk/app/scripts/doctor-server.sh" \
  "  Logs:     journalctl -u taskdesk -f"

step "5. Your invite link"
if dry; then
  info "would print an invite link for $OWNER_ID (sudo taskdesk-join)"
  exit 0
fi
if [ -s "$ETC/claim" ]; then
  # A setup without SSH: the same code also goes, sealed, to the person's setup page, and taskdesk-claim.timer keeps a
  # fresh one there until their first device joined (at most 48 hours). The code itself is not in the install log.
  # The token is in the user data, which the cloud's metadata service hands to anyone on the machine who asks: from
  # here on only root may (also with WITH_HARDEN=0; harden.sh did it already otherwise).
  metadata_guard "$ROOT/deploy"
  setup_step join "An invite link for $OWNER_ID"
  code="$("$HERE/mesh.sh" --join "$OWNER_ID" --raw)" || die "no invite link (mesh.sh --join failed)"
  printf '%s' "$code" | setup_report join "$(($(date +%s) * 1000 + 30 * 60 * 1000))"
  # shellcheck disable=SC2034 # read by lib.sh's EXIT trap
  SR_STEP=""
  install_copy "$HERE/taskdesk-claim" /usr/local/sbin/taskdesk-claim 0755
  install_copy "$ROOT/deploy/taskdesk-claim.service" /etc/systemd/system/taskdesk-claim.service
  install_copy "$ROOT/deploy/taskdesk-claim.timer" /etc/systemd/system/taskdesk-claim.timer
  if systemd_up; then
    systemctl daemon-reload
    systemctl enable --quiet --now taskdesk-claim.timer && ok "taskdesk-claim.timer: a fresh code on your setup page until your first device joined"
  fi
  printf '\nYour invite link is on the setup page you made the setup token with (the desktop app or taskdesk.dev/setup).\n'
  printf 'Over SSH: sudo taskdesk-join\n'
  JOIN_REF="invite link on your setup page"
else
  "$HERE/mesh.sh" --join "$OWNER_ID"
  JOIN_REF="invite link above"
fi
echo "SSH: $SSH_NOTE"
echo "The $JOIN_REF is for a computer: install the desktop app (Mac, Windows, Linux: https://github.com/taskdeskdev/taskdesk/releases/tag/desktop) and paste it there (on a Mac also File › Server › Add Server…). Connecting also sets that computer up as yours."
echo "Your phone: after that, open Settings › Environments › Taskdesk network › Add a phone on the computer and scan that code with the phone app."
echo "The code works once, for 30 minutes. A new one: sudo taskdesk-join"
