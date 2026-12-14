#!/usr/bin/env bash
# The Taskdesk network: this server's own network for its people's computers and phones, without a Tailscale account
# (docs/mesh.md). Run as root on a Taskdesk server (after install-server.sh):
#
#   sudo ./scripts/server/mesh.sh                          # set up (or repair) the network
#   sudo TASKDESK_MESH_HOST=mesh.example.com ./scripts/server/mesh.sh   # with your own name for it
#   sudo ./scripts/server/mesh.sh --join <person id>        # a one-time invite link for that person's first device
#                                                          # (also: sudo taskdesk-join [person id]); --raw: the code only
#   sudo ./scripts/server/mesh.sh --dry-run                # show what it would do
#   sudo TASKDESK_SIGNIN_PORT=off ./scripts/server/mesh.sh # without the sign-in address (step 5)
#
# Safe to run again; each step is skipped when already done. What it does:
#  1. ufw (when active): 443/tcp, 3478/udp, 41642/udp (direct connections to the node) and the sign-in port (8444/tcp)
#     open, first: Let's Encrypt must reach 443 for the certificate. Headscale binds the public address itself.
#  2. Headscale (scripts/install-headscale.sh, pinned) as taskdesk-headscale.service, user `headscale`, public on
#     443/tcp with a Let's Encrypt certificate (TLS-ALPN-01) for TASKDESK_MESH_HOST, its own relay (DERP) and STUN on
#     3478/udp, no outside relay map: nothing goes through Tailscale's servers. TASKDESK_MESH_HOST defaults to
#     <public IPv4 with dashes>.sslip.io (a public DNS name for the address, no domain needed); a name of your own
#     must point at this server (A record). Kept in /etc/taskdesk/mesh.conf. No certificate: the reason from Headscale's
#     log (lib.sh le_problem); Let's Encrypt's limit per name on the default name: <ip>.nip.io by itself (#1198).
#  3. The access rule: every person's devices may reach only this server (tag:taskdesk), never each other's.
#  4. The server's own node: a second tailscaled in userspace (taskdesk-mesh.service; the system's Tailscale, if any,
#     is not touched), logged in with a tagged key, with `serve` on port 80 (the web UI, to /run/taskdesk/http.sock,
#     forwarding the device's person as Tailscale-User-Login), 5272 (the phone listener) and 22 (TCP to sshd on
#     127.0.0.1, so SSH keys still decide access).
#  5. The server's own sign-in address (server/signinreturn.ts): https://<TASKDESK_MESH_HOST>:<TASKDESK_SIGNIN_PORT,
#     8444> on the public address, where connector sign-ins come back from every device (a phone needs no Taskdesk
#     network for it). Headscale's certificate for that name is copied for the service on every renewal
#     (deploy/taskdesk-signin-cert.{service,path,timer}). Kept in mesh.conf; TASKDESK_SIGNIN_PORT=off leaves it out.
#  6. /usr/local/sbin/taskdesk-join (scripts/server/taskdesk-join: an invite link later); /etc/taskdesk/env:
#     TASKDESK_MESH_CONTROL, TASKDESK_MESH_NAME, TASKDESK_TAILSCALE_BIN (the shim that asks only this node), the
#     server's mesh name in TASKDESK_PUBLIC_HOSTS; the service joins group headscale (its CLI socket) and restarts.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
# shellcheck source-path=SCRIPTDIR source=lib.sh
. "$HERE/lib.sh"
parse_dry "$@"
set -- "${ARGS[@]+"${ARGS[@]}"}"
JOIN=""
RAW=0
case "${1:-}" in
  "") ;;
  --join)
    JOIN="${2:-}"
    [ -n "$JOIN" ] || die "--join needs a person id (or 'owner' on a server without people.json)"
    case "${3:-}" in "") ;; --raw) RAW=1 ;; *) die "unknown option $3 (--join <person> [--raw])" ;; esac
    ;;
  -h | --help) sed -n '2,31p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) die "unknown option $1 (--join <person> [--raw], --dry-run)" ;;
esac
need_root

ETC=/etc/taskdesk
ENV_FILE=$ETC/env
SETTINGS=$ETC/mesh.conf
HS_ETC=/etc/headscale
HS_LIB=/var/lib/headscale
SOCK=/run/taskdesk/http.sock
MOBILE_PORT="${TASKDESK_MOBILE_PORT:-5272}"
BASE_DOMAIN=mesh.internal
NODE_NAME=taskdesk
MESH_NAME="$NODE_NAME.$BASE_DOMAIN"
NODE_SOCK=/run/taskdesk-mesh/tailscaled.sock
NODE="tailscale --socket=$NODE_SOCK"

missing() { if dry; then warn "$1"; else die "$1"; fi; }
have tailscale || missing "tailscale is missing: run scripts/install-server.sh first (the network uses its client for the server's node)"
have jq || missing "jq is missing: apt-get install -y jq"
[ -x /usr/sbin/tailscaled ] || missing "/usr/sbin/tailscaled is missing: run scripts/install-server.sh first"

PUBLIC_IP=""
BIND_IP="0.0.0.0"
DIRECT_IP=""
IFS='|' read -r PUBLIC_IP BIND_IP <<<"$(mesh_addresses || true)"
[ "$BIND_IP" = "0.0.0.0" ] || DIRECT_IP="$BIND_IP"
# Chosen by the person (given now, or kept from an earlier run): never replaced by the fallback name below.
HOST_CHOSEN=0
{ [ -n "${TASKDESK_MESH_HOST:-}" ] || grep -q '^TASKDESK_MESH_HOST=.' "$SETTINGS" 2>/dev/null; } && HOST_CHOSEN=1
DEFAULT_HOST=""
[ -n "$PUBLIC_IP" ] && DEFAULT_HOST="${PUBLIC_IP//./-}.sslip.io"
MESH_HOST="$(keep_setting "$SETTINGS" TASKDESK_MESH_HOST "$DEFAULT_HOST")"
[ -n "$MESH_HOST" ] || die "no public IPv4 address found (neither on an interface nor from cloud metadata): behind NAT, set TASKDESK_MESH_HOST=<a name that points at this server> with 443/tcp and 3478/udp forwarded to it"
printf '%s' "$MESH_HOST" | grep -Eq '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' || die "TASKDESK_MESH_HOST must be a plain host name, not $MESH_HOST"
CONTROL="https://$MESH_HOST"
# The sign-in address's port (step 5): kept in mesh.conf; off leaves the address out. Never 443 (Headscale) nor the
# published pages' port (pages.sh, 8443 by default).
SIGNIN_PORT="$(keep_setting "$SETTINGS" TASKDESK_SIGNIN_PORT 8444)"
PAGES_PORT="$(sed -n 's/^TASKDESK_PAGES_PORT=//p' "$ETC/pages.conf" 2>/dev/null | tail -1 || true)"
if [ "$SIGNIN_PORT" != off ]; then
  { printf '%s' "$SIGNIN_PORT" | grep -Eq '^[0-9]{4,5}$' && [ "$SIGNIN_PORT" -le 65535 ] && [ "$SIGNIN_PORT" != "${PAGES_PORT:-8443}" ] && [ "$SIGNIN_PORT" != "$MOBILE_PORT" ] && [ "$SIGNIN_PORT" != 5270 ]; } ||
    die "TASKDESK_SIGNIN_PORT must be a free port from 1024 to 65535 (not 443, ${PAGES_PORT:-8443} of published pages, 5270 or $MOBILE_PORT), or off"
fi
SIGNIN_DIR=/var/lib/taskdesk-signin

hs() { headscale -c "$HS_ETC/config.yaml" "$@"; }

# note_join_key <key id> <headscale user>: keeps the id of a desktop invite link made here in the service's data
# (mesh-join-keys.json, the format of mesh-keys.json; 30 days, far past a code's 30 minutes). Never the key itself.
note_join_key() {
  local kid="$1" user="$2" data="${TASKDESK_DATA:-/srv/taskdesk/data}" file tmp now
  printf '%s' "$kid" | grep -Eq '^[0-9]+$' || return 1
  [ -d "$data" ] || return 1
  file="$data/mesh-join-keys.json"
  tmp="$file.tmp-$$"
  now=$(($(date +%s) * 1000))
  { { [ -s "$file" ] && jq -ce 'objects' "$file" 2>/dev/null; } || echo '{}'; } |
    jq --arg id "$kid" --arg u "$user" --argjson now "$now" \
      'with_entries(select(($now - (.value.at // 0)) < 2592000000)) + {($id): {user: $u, kind: "desktop", at: $now}}' >"$tmp" || { rm -f "$tmp"; return 1; }
  chown --reference="$data" "$tmp" 2>/dev/null || true
  chmod 0600 "$tmp"
  mv -f "$tmp" "$file"
}

# --join: a one-time code for a person's first device (the app's Settings › Environments › Taskdesk network makes the next ones).
if [ -n "$JOIN" ]; then
  printf '%s' "$JOIN" | grep -Eq '^[a-z0-9][a-z0-9-]{0,62}$' || die "not a person id: $JOIN"
  user="$JOIN@taskdesk.invalid"
  id="$(hs users list -o json | jq -r --arg u "$user" '.[]? | select(.name == $u) | .id')"
  [ -n "$id" ] || id="$(hs users create "$user" -o json | jq -r .id)"
  made="$(hs preauthkeys create --user "$id" --expiration 30m -o json)"
  key="$(jq -r .key <<<"$made")"
  # The key's id (never the key) goes where the service looks for codes the person made (server/mesh.ts
  # joinedWithOwnCode): a computer that joins with this code is theirs, so its channel is paired at once and the app
  # never shows "waits for your OK" for it. Only root makes these codes (the setup page's first code, taskdesk-claim,
  # sudo taskdesk-join), so the note is as trustworthy as the service's own.
  note_join_key "$(jq -r '.id // empty' <<<"$made")" "$user" || printf 'mesh.sh: could not note the invite link (the computer will ask for an OK once)\n' >&2
  name="$(sed -n 's/^TASKDESK_MESH_NAME=//p' "$ENV_FILE" | tail -1)"
  code="taskdesk://join?control=$(jq -rn --arg v "$CONTROL" '$v|@uri')&target=$(jq -rn --arg v "${name:-$MESH_NAME}:80" '$v|@uri')&key=$key"
  if [ "$RAW" = 1 ]; then printf '%s\n' "$code"; exit 0; fi
  printf '\nInvite link for %s, for a computer (one device, valid 30 minutes). Paste it into the desktop app (Windows, Linux: its\nfirst page; Mac: File › Server › Add Server…, or open the link). For your phone: after that, on the computer, open\nSettings › Environments › Taskdesk network › Add a phone and scan that code with the phone app.\n\n  %s\n\n' "$JOIN" "$code"
  if have qrencode; then qrencode -t ANSIUTF8 "$code"; fi
  exit 0
fi

step "1. Firewall (before Headscale asks Let's Encrypt for its certificate)"
if have ufw && ufw status 2>/dev/null | grep -q "Status: active"; then
  # Only ufw on this server: a firewall in front of it (the provider's cloud firewall, a security group) is not visible
  # from here, so the lines say "ufw allows", never "open"; Let's Encrypt's answer in step 3 shows whether 443/tcp gets
  # through from outside (#1198).
  run ufw allow 443/tcp comment 'Taskdesk network (Headscale)' >/dev/null && ok "ufw allows 443/tcp"
  run ufw allow 3478/udp comment 'Taskdesk network (STUN)' >/dev/null && ok "ufw allows 3478/udp"
  run ufw allow 41642/udp comment 'Taskdesk network (direct connections)' >/dev/null && ok "ufw allows 41642/udp"
  if [ "$SIGNIN_PORT" != off ]; then
    run ufw allow "$SIGNIN_PORT/tcp" comment 'Taskdesk sign-ins (connector sign-ins come back here)' >/dev/null && ok "ufw allows $SIGNIN_PORT/tcp"
  fi
  info "a firewall in front of the server (the provider's cloud firewall or security group) must let them in too; ufw cannot see it"
else
  info "ufw is not active: make sure 443/tcp, 3478/udp, 41642/udp$([ "$SIGNIN_PORT" = off ] || printf ' and %s/tcp' "$SIGNIN_PORT") reach this server"
fi

step "2. Headscale ($CONTROL)"
run "$ROOT/scripts/install-headscale.sh"
if ! id headscale >/dev/null 2>&1; then run useradd --system --home-dir "$HS_LIB" --shell /usr/sbin/nologin headscale && { dry || ok "user headscale"; }; fi
dry || install -d -m 0750 -o root -g headscale "$HS_ETC"
V4_LINE=""
[ -n "$PUBLIC_IP" ] && V4_LINE="    ipv4: $PUBLIC_IP"
hs_config() {
  write_file "$HS_ETC/config.yaml" 0640 root:headscale <<EOF
# Written by Taskdesk's scripts/server/mesh.sh (docs/mesh.md). Run the script again instead of editing.
server_url: $CONTROL
listen_addr: ${BIND_IP}:443
metrics_listen_addr: 127.0.0.1:9098
grpc_listen_addr: 127.0.0.1:50443
grpc_allow_insecure: false
noise:
  private_key_path: $HS_LIB/noise_private.key
prefixes:
  v4: 100.88.0.0/16  # private-scan: allow the network's own address range, not a host
  v6: fd7a:115c:a1e0:7a5d::/64
  allocation: random
derp:
  server:
    enabled: true
    region_id: 999
    region_code: taskdesk
    region_name: Taskdesk
    verify_clients: true
    stun_listen_addr: 0.0.0.0:3478
    private_key_path: $HS_LIB/derp_server_private.key
    automatically_add_embedded_derp_region: true
$V4_LINE
  urls: []
  paths: []
  auto_update_enabled: false
disable_check_updates: true
node:
  expiry: 0
database:
  type: sqlite
  sqlite:
    path: $HS_LIB/db.sqlite
    write_ahead_log: true
acme_url: https://acme-v02.api.letsencrypt.org/directory
acme_email: ""
tls_letsencrypt_hostname: $MESH_HOST
tls_letsencrypt_cache_dir: $HS_LIB/cache
tls_letsencrypt_challenge_type: TLS-ALPN-01
log:
  level: info
policy:
  mode: file
  path: $HS_ETC/policy.hujson
dns:
  magic_dns: true
  base_domain: $BASE_DOMAIN
  override_local_dns: false
  nameservers:
    global: []
unix_socket: /run/headscale/headscale.sock
unix_socket_permission: "0770"
logtail:
  enabled: false
EOF
}
hs_config
CONF_CHANGED=$CHANGED

step "3. Access rule: each device reaches only this server"
write_file "$HS_ETC/policy.hujson" 0640 root:headscale <<'EOF'
// Written by Taskdesk's scripts/server/mesh.sh. People's devices reach the Taskdesk server only (tag:taskdesk), never
// one another. Tags come only from keys Taskdesk makes.
{
  "tagOwners": { "tag:taskdesk": [] },
  "acls": [
    { "action": "accept", "src": ["autogroup:member"], "dst": ["tag:taskdesk:*"] }
  ]
}
EOF
[ "$CHANGED" = 1 ] && CONF_CHANGED=1
install_copy "$ROOT/deploy/taskdesk-headscale.service" /etc/systemd/system/taskdesk-headscale.service
if systemd_up; then
  run systemctl daemon-reload
  run systemctl enable --quiet taskdesk-headscale.service
  if [ "$CONF_CHANGED" = 1 ] || [ "$CHANGED" = 1 ]; then run systemctl restart taskdesk-headscale.service; else run systemctl start taskdesk-headscale.service; fi
  if ! dry; then
    for _ in $(seq 40); do hs users list >/dev/null 2>&1 && break; sleep 0.5; done
    hs users list >/dev/null 2>&1 || die "Headscale did not start: journalctl -u taskdesk-headscale -n 50"
  fi
  ok "taskdesk-headscale.service running"
fi

# The certificate: Headscale asks Let's Encrypt for it in its first seconds (TLS-ALPN-01 on 443). No certificate after
# a minute and a half: Headscale's log says why (le_problem in lib.sh, #1198). Passing errors of Let's Encrypt
# (accountDoesNotExist, "No such authorization" on a new account) are waited out, up to 10 minutes (le_wait, #1327). Mostly 443/tcp does not reach this server
# from outside (a firewall of the cloud provider, which nothing on the server can open; the message then says so and how
# to open it at this provider, fw_fix); after reinstalls on one IP,
# Let's Encrypt's limit of 5 certificates per name in 7 days, as the default <ip>.sslip.io name stays the same: then a
# default name moves to <ip>.nip.io by itself (le_fallback; kept in mesh.conf), a name the person chose never does.
setup_report info "meshHost=$MESH_HOST" ${PUBLIC_IP:+"ip=$PUBLIC_IP"} "current=Let's Encrypt certificate for $MESH_HOST (443/tcp must reach this server)"
CERT_CONNECT_IP="${DIRECT_IP:-127.0.0.1}"
cert_ok() { curl -fsS --max-time 5 --resolve "$MESH_HOST:443:$CERT_CONNECT_IP" "https://$MESH_HOST/health" >/dev/null 2>&1; }
# acme_log [SINCE]: Headscale's newest ACME lines, whole (since an epoch second, else the last 1000 lines), without the
# handshake noise of cert_ok (le_lines).
acme_log() {
  local range=(-n 1000)
  [ -z "${1:-}" ] || range=(--since "@$1")
  journalctl -u taskdesk-headscale "${range[@]}" --no-pager 2>/dev/null | le_lines | tail -3 || true
}
node_running() { [ "$($NODE status --json 2>/dev/null | jq -r '.BackendState // ""' 2>/dev/null)" = Running ]; }
CERT_OK=1
LE_LINE=""
if systemd_up && ! dry && have curl; then
  since=""
  if ! le_wait "$MESH_HOST"; then
    other="$(le_fallback "$MESH_HOST" "$DEFAULT_HOST" "$HOST_CHOSEN" "$PUBLIC_IP" "$(acme_log)")"
    if [ -n "$other" ] && ! node_running; then
      warn "Let's Encrypt has issued too many certificates for $MESH_HOST this week (5 per name in 7 days): the network takes $other instead"
      MESH_HOST="$other"
      CONTROL="https://$MESH_HOST"
      TASKDESK_MESH_HOST="$MESH_HOST" keep_setting "$SETTINGS" TASKDESK_MESH_HOST "" >/dev/null
      hs_config
      since="$(date +%s)"
      run systemctl restart taskdesk-headscale.service
      for _ in $(seq 40); do hs users list >/dev/null 2>&1 && break; sleep 0.5; done
      setup_report info "meshHost=$MESH_HOST" "current=Let's Encrypt certificate for $MESH_HOST (443/tcp must reach this server)"
      le_wait "$MESH_HOST" 90 "${TASKDESK_CERT_WAIT:-600}" "$since" || true
    fi
  fi
  if cert_ok; then
    ok "Let's Encrypt certificate for $MESH_HOST"
  else
    CERT_OK=0
    acme="$(acme_log "$since")"
    LE_LINE="$(le_problem "$MESH_HOST" "$PUBLIC_IP" "$acme")"
    warn "$LE_LINE"
    last="$(printf '%s\n' "$acme" | tail -1 | cut -c1-240)"
    [ -z "$last" ] || info "Headscale says: $last"
    setup_report info "current=$LE_LINE"
  fi
fi

step "4. The server's own node ($MESH_NAME)"
install_copy "$ROOT/deploy/taskdesk-mesh.service" /etc/systemd/system/taskdesk-mesh.service
if systemd_up; then
  run systemctl daemon-reload
  run systemctl enable --quiet --now taskdesk-mesh.service
  dry || for _ in $(seq 40); do [ -S "$NODE_SOCK" ] && break; sleep 0.5; done
fi
state="$($NODE status --json 2>/dev/null | jq -r '.BackendState // "NoState"' 2>/dev/null || echo NoState)"
if [ "$state" = Running ]; then
  ok "already on the network ($($NODE ip -4 2>/dev/null | head -1))"
elif dry; then
  info "would log the node in with a tagged one-time key"
else
  sid="$(hs users list -o json | jq -r '.[]? | select(.name == "taskdesk") | .id')"
  [ -n "$sid" ] || sid="$(hs users create taskdesk -o json | jq -r .id)"
  key="$(hs preauthkeys create --user "$sid" --tags tag:taskdesk --expiration 10m -o json | jq -r .key)"
  keyf="$(mktemp)"; chmod 600 "$keyf"; printf '%s' "$key" >"$keyf"
  rc=0
  $NODE up --login-server="$CONTROL" --auth-key="file:$keyf" --hostname="$NODE_NAME" --accept-dns=false --timeout=90s || rc=$?
  rm -f "$keyf"
  if [ "$rc" != 0 ]; then
    [ "$CERT_OK" = 1 ] || die "$LE_LINE The server's own node could not join without it (journalctl -u taskdesk-headscale)."
    die "the node could not join (is $MESH_HOST reachable on 443 from here? journalctl -u taskdesk-headscale)"
  fi
  ok "on the network ($($NODE ip -4 | head -1))"
fi
if dry; then
  info "would serve :80 → $SOCK, :$MOBILE_PORT → 127.0.0.1:$MOBILE_PORT and :22 → 127.0.0.1:22 on the node"
else
  $NODE serve --bg --http=80 "unix:$SOCK" >/dev/null && ok "web UI on http://$MESH_NAME (the network only)"
  $NODE serve --bg --http="$MOBILE_PORT" "http://127.0.0.1:$MOBILE_PORT" >/dev/null && ok "phone listener on $MESH_NAME:$MOBILE_PORT"
  if have sshd || [ -x /usr/sbin/sshd ]; then
    $NODE serve --bg --tcp=22 "tcp://127.0.0.1:22" >/dev/null && ok "SSH on $MESH_NAME:22 (the network only)"
  fi
fi

step "5. Sign-in address"
SIGNIN_UNITS=(taskdesk-signin-cert.path taskdesk-signin-cert.timer)
if [ "$SIGNIN_PORT" = off ]; then
  if systemd_up; then run systemctl disable --now "${SIGNIN_UNITS[@]}" >/dev/null 2>&1 || true; fi
  ok "off (TASKDESK_SIGNIN_PORT=off): connector sign-ins come back to a public name or the desktop app only"
else
  # headscale writes the copy (it owns the source), the setgid group taskdesk lets the service read it.
  dry || install -d -m 2750 -o headscale -g taskdesk "$SIGNIN_DIR"
  dry || install -d -m 0755 /usr/local/libexec
  install_copy "$HERE/signin-cert-copy.sh" /usr/local/libexec/taskdesk-signin-cert 0755
  for u in service path timer; do
    sed "s/@HOST@/$MESH_HOST/g" "$ROOT/deploy/taskdesk-signin-cert.$u" | write_file "/etc/systemd/system/taskdesk-signin-cert.$u" 0644
  done
  if systemd_up; then
    run systemctl daemon-reload
    run systemctl enable --quiet --now "${SIGNIN_UNITS[@]}"
    # The copy now (the path unit only sees the next change); no certificate yet: the path unit copies it when it comes.
    if [ -f "$HS_LIB/cache/$MESH_HOST" ]; then
      run systemctl start taskdesk-signin-cert.service && ok "certificate for $MESH_HOST copied to $SIGNIN_DIR/cert.pem (again on every renewal)"
    else
      warn "no certificate for $MESH_HOST yet: it is copied as soon as Headscale has one"
    fi
  fi
  ok "https://$MESH_HOST:$SIGNIN_PORT takes connector sign-ins back, from every device"
  info "a firewall in front of the server (the provider's cloud firewall or security group) must let in $SIGNIN_PORT/tcp too"
fi

step "6. Taskdesk settings"
install_copy "$HERE/taskdesk-tailscale" /usr/local/bin/taskdesk-tailscale 0755
install_copy "$HERE/taskdesk-join" /usr/local/sbin/taskdesk-join 0755
dry || install -d -m 0700 "$ETC"
touch_env=0
set_env "$ENV_FILE" TASKDESK_MESH_CONTROL "$CONTROL" && touch_env=1
set_env "$ENV_FILE" TASKDESK_MESH_NAME "$MESH_NAME" && touch_env=1
set_env "$ENV_FILE" TASKDESK_TAILSCALE_BIN /usr/local/bin/taskdesk-tailscale && touch_env=1
set_env "$ENV_FILE" TASKDESK_SIGNIN_PORT "$SIGNIN_PORT" && touch_env=1
set_env "$ENV_FILE" TASKDESK_SIGNIN_ADDR "${BIND_IP:-0.0.0.0}" && touch_env=1
hosts="$(sed -n 's/^TASKDESK_PUBLIC_HOSTS=//p' "$ENV_FILE" 2>/dev/null | tail -1 || true)"
case ",$hosts," in
  *",$MESH_NAME,"*) ;;
  *) set_env "$ENV_FILE" TASKDESK_PUBLIC_HOSTS "${hosts:+$hosts,}$MESH_NAME" && touch_env=1 ;;
esac
write_file /etc/systemd/system/taskdesk.service.d/mesh.conf 0644 <<'EOF'
# Written by scripts/server/mesh.sh: the service makes invite links through Headscale's CLI socket (group headscale).
[Service]
SupplementaryGroups=headscale
EOF
[ "$CHANGED" = 1 ] && touch_env=1
if [ "$touch_env" = 1 ] && systemd_up; then
  run systemctl daemon-reload
  run systemctl restart taskdesk.service && ok "taskdesk.service restarted"
else
  ok "unchanged"
fi

printf '\nThe Taskdesk network is up: %s\n' "$CONTROL"
[ "$SIGNIN_PORT" = off ] || printf 'Sign-ins come back to https://%s:%s (open %s/tcp in a cloud firewall in front of the server too).\n' "$MESH_HOST" "$SIGNIN_PORT" "$SIGNIN_PORT"
printf 'First device of a person: sudo taskdesk-join <person id>; then Settings › Environments › Taskdesk network in the app.\n'
