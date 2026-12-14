#!/usr/bin/env bash
# Base hardening for a Taskdesk server (optional; install-server.sh runs it with WITH_HARDEN=1). Run as root:
#
#   sudo ./scripts/server/harden.sh                 # packages, updates, journald, sysctl, swap, SSH keys only, firewall
#   sudo ./scripts/server/harden.sh --lockdown      # close public SSH (once SSH over the Taskdesk network works)
#   sudo ./scripts/server/harden.sh --undo-lockdown # open public SSH again
#   sudo ./scripts/server/harden.sh --dry-run       # show what would change, change nothing
#
# Safe to run again. What it does:
# - unattended-upgrades for security and normal updates (also the apt repos install-server.sh adds), never an automatic
#   reboot: agents work overnight. scripts/server/auto-reboot.sh reboots in a quiet window instead.
# - needrestart restarts other services by itself and asks nothing (install-server.sh keeps it away from Taskdesk).
# - journald capped (JOURNAL_MAX, default 2G), no mDNS/LLMNR listeners, more inotify watches and open files (big repos,
#   many worktrees, many watchers), a swapfile (SWAP_GB, default: half the RAM, at most 16; 0 = none).
# - sshd: keys only, no passwords; root keeps its key login (PermitRootLogin prohibit-password) when root has an
#   authorized key (cloud providers put yours there), else no root login. With no key at all SSH stays as it is,
#   passwords included, with a warning.
# - ufw: deny everything inbound except public SSH (22, fail2ban, until --lockdown) and, with the Taskdesk network set
#   up (docs/mesh.md), 443/tcp and 3478/udp (Headscale and its relay), 41642/udp (the server's node) and the sign-in
#   port mesh.sh chose (TASKDESK_SIGNIN_PORT, 8444/tcp). Docker bypasses ufw for published ports: limits.sh makes Docker
#   publish on 127.0.0.1 by default. Rules someone made for a system Tailscale (tailscale0, 41641/udp; Taskdesk does not
#   use it any more, TAS-298) are never added nor deleted: they stay as they are.
#
# --lockdown checks first that SSH works over the Taskdesk network (mesh node up, TCP 22 served to 127.0.0.1:22, sshd
# listening, and at least one authorized key), and refuses when this shell came in over a public address (FORCE=1
# overrides). If you lock yourself out anyway: your provider's console or rescue system, then `ufw allow 22/tcp`.
#
# Settings (environment): JOURNAL_MAX=2G SWAP_GB=<auto> SWAPPINESS=10 SSH_HARDEN=1 FIREWALL=1 FAIL2BAN=1 TZ_NAME=<keep>.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source-path=SCRIPTDIR source=lib.sh
. "$HERE/lib.sh"
parse_dry "$@"
set -- "${ARGS[@]+"${ARGS[@]}"}"
MODE=apply
case "${1:-}" in
  "") ;;
  --lockdown) MODE=lockdown ;;
  --undo-lockdown) MODE=undo ;;
  -h | --help) sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) die "unknown option $1 (--lockdown, --undo-lockdown, --dry-run)" ;;
esac
need_root

STATE=/etc/taskdesk/harden
LOCKED="$STATE/locked-down"
JOURNAL_MAX="${JOURNAL_MAX:-2G}"
SWAPPINESS="${SWAPPINESS:-10}"
if [ -z "${SWAP_GB:-}" ]; then
  SWAP_GB=$(($(mem_mib) / 2048))
  [ "$SWAP_GB" -le 16 ] || SWAP_GB=16
  [ "$SWAP_GB" -ge 2 ] || SWAP_GB=2
fi

MESH_SOCK=/run/taskdesk-mesh/tailscaled.sock
mesh_node_ip4() { have tailscale && [ -S "$MESH_SOCK" ] && tailscale --socket="$MESH_SOCK" ip -4 2>/dev/null | head -1; }
mesh_ssh_served() { have tailscale && [ -S "$MESH_SOCK" ] && [ -n "$(tailscale --socket="$MESH_SOCK" serve status --json 2>/dev/null | jq -r '.TCP["22"].TCPForward // empty' 2>/dev/null)" ]; }
sshd_listening() { have ss && ss -Hltn 'sport = :22' 2>/dev/null | awk '{print $4}' | grep -Eq '^(0\.0\.0\.0|\*|\[::\]|127\.0\.0\.1|\[::1\]):22$'; }
has_ssh_keys() {
  local uid home shell
  while IFS=: read -r _ _ uid _ _ home shell; do
    { [ "$uid" = 0 ] || [ "$uid" -ge 1000 ]; } || continue
    case "$shell" in */nologin | */false) continue ;; esac
    [ -s "$home/.ssh/authorized_keys" ] && return 0
  done </etc/passwd
  return 1
}
# The Taskdesk network is the only private way in (TAS-298): set up when bootstrap.sh wrote mesh into
# /etc/taskdesk/network or mesh.sh put TASKDESK_MESH_CONTROL into the env file. A system tailscaled this machine runs
# for anything else changes nothing here.
mesh_up() { [ "$(head -1 /etc/taskdesk/network 2>/dev/null)" = mesh ] || grep -q '^TASKDESK_MESH_CONTROL=' /etc/taskdesk/env 2>/dev/null; }
mesh_way_in() { mesh_up; }
locked_down() { [ -f "$LOCKED" ]; }

# ---- ufw ------------------------------------------------------------------------------------------------------------
firewall() {
  [ "${FIREWALL:-1}" = 1 ] || { warn "firewall skipped (FIREWALL=0)"; return 0; }
  have ufw || { [ -n "${_APT_UPDATED:-}" ] || run "$APT_UPDATE"; apt_install ufw; }
  run ufw --force default deny incoming >/dev/null
  run ufw --force default allow outgoing >/dev/null
  run ufw --force default deny routed >/dev/null
  open=""
  if mesh_up; then
    run ufw allow 443/tcp comment 'Taskdesk network (Headscale)' >/dev/null
    run ufw allow 3478/udp comment 'Taskdesk network (STUN)' >/dev/null
    run ufw allow 41642/udp comment 'Taskdesk network (direct connections)' >/dev/null
    open="443/tcp, 3478/udp and 41642/udp (the Taskdesk network)"
    # The server's own sign-in address (mesh.sh step 5, server/signinreturn.ts), when it has one.
    signin="$(sed -n 's/^TASKDESK_SIGNIN_PORT=//p' /etc/taskdesk/env 2>/dev/null | tail -1 || true)"
    if printf '%s' "$signin" | grep -Eq '^[0-9]{4,5}$'; then
      run ufw allow "$signin/tcp" comment 'Taskdesk sign-ins (connector sign-ins come back here)' >/dev/null
      open="$open, $signin/tcp (sign-ins)"
    fi
  fi
  if locked_down; then
    run ufw delete allow 22/tcp >/dev/null 2>&1 || true
    ok "public SSH stays closed (lockdown done)"
  else
    run ufw allow 22/tcp comment 'public ssh until harden.sh --lockdown' >/dev/null
    info "public SSH (22) open until harden.sh --lockdown"
  fi
  run ufw logging low >/dev/null
  run ufw --force enable >/dev/null
  locked_down || open="22/tcp${open:+, $open}"
  ok "ufw: deny inbound, allow ${open:-nothing}"

  if locked_down || [ "${FAIL2BAN:-1}" != 1 ]; then
    systemd_up && run systemctl disable --now fail2ban >/dev/null 2>&1 || true
    ok "fail2ban off (SSH is not public, or FAIL2BAN=0)"
  else
    have fail2ban-server || apt_install fail2ban
    write_file /etc/fail2ban/jail.d/taskdesk.local <<'EOF'
# Written by Taskdesk's scripts/server/harden.sh: guards public SSH until --lockdown closes it.
[DEFAULT]
bantime = 1h
findtime = 10m
maxretry = 5
banaction = ufw
# never ban the Taskdesk network's addresses
ignoreip = 127.0.0.1/8 ::1 100.64.0.0/10 fd7a:115c:a1e0::/48

[sshd]
enabled = true
backend = systemd
EOF
    if systemd_up; then
      run systemctl enable fail2ban >/dev/null 2>&1
      if changed || ! systemctl is-active -q fail2ban; then run systemctl restart fail2ban; fi
    fi
    ok "fail2ban guards public SSH"
  fi
}

# ---- lockdown -------------------------------------------------------------------------------------------------------
if [ "$MODE" = undo ]; then
  step "Open public SSH again"
  run rm -f "$LOCKED"
  firewall
  exit 0
fi

if [ "$MODE" = lockdown ]; then
  step "Lockdown: SSH only over the Taskdesk network"
  mesh_way_in || die "the Taskdesk network is not set up: run sudo scripts/server/mesh-first.sh first (docs/mesh.md)"
  mip="$(mesh_node_ip4 || true)"
  [ -n "$mip" ] || die "the Taskdesk network node is not up: run sudo scripts/server/mesh.sh first"
  mesh_ssh_served || die "SSH is not forwarded on the Taskdesk network yet: run sudo scripts/server/mesh.sh first"
  sshd_listening || die "sshd is not listening on port 22: you would have no way in"
  has_ssh_keys || die "no account has ~/.ssh/authorized_keys: key-only SSH over the Taskdesk network would lock you out"
  ok "Taskdesk network up ($mip); SSH forwarded to 127.0.0.1:22; sshd listening"
  if [ -n "${SSH_CONNECTION:-}" ]; then
    from="${SSH_CONNECTION%% *}"
    case "$from" in
      127.0.0.1 | ::1 | 100.* | fd7a:115c:a1e0:*) ok "this shell came in over the Taskdesk network ($from)" ;;
      *) [ "${FORCE:-0}" = 1 ] || die "this shell came in over a public address ($from). Connect over the Taskdesk network first (Settings › Environments › Taskdesk network), check it works, then run again (or FORCE=1)." ;;
    esac
  fi
  run install -d -m 0700 "$STATE"
  run touch "$LOCKED"
  firewall
  echo
  echo "  Check from another device: SSH over the Taskdesk network works; ssh to the public address times out."
  echo "  If you get locked out: use your provider's console and run \`ufw allow 22/tcp\`."
  exit 0
fi

# ---- apply ----------------------------------------------------------------------------------------------------------
step "Packages and automatic updates"
if [ -n "${TZ_NAME:-}" ]; then run timedatectl set-timezone "$TZ_NAME"; ok "time zone $TZ_NAME"; fi
run "$APT_UPDATE"
_APT_UPDATED=1
apt_install ca-certificates curl gnupg unattended-upgrades needrestart sudo jq ufw fail2ban
write_file /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
write_file /etc/apt/apt.conf.d/52taskdesk-unattended <<'EOF'
// Written by Taskdesk's scripts/server/harden.sh: security and normal updates, also the third-party repos
// install-server.sh adds. Never reboots by itself: agents work overnight (scripts/server/auto-reboot.sh).
Unattended-Upgrade::Origins-Pattern {
  "origin=${distro_id},archive=${distro_codename}";
  "origin=${distro_id},archive=${distro_codename}-security";
  "origin=${distro_id},archive=${distro_codename}-updates";
  "origin=Docker";
  "origin=Tailscale"; // the tailscale package: the Taskdesk network node's engine
  "origin=GitHub CLI";
  "origin=. nodistro,label=.";
  "origin=Google LLC";
};
Unattended-Upgrade::Remove-Unused-Dependencies "true";
Unattended-Upgrade::Automatic-Reboot "false";
EOF
systemd_up && run systemctl enable --now unattended-upgrades >/dev/null 2>&1 || true
ok "unattended-upgrades on, no automatic reboot"
if [ -d /etc/needrestart ] || dry; then
  write_file /etc/needrestart/conf.d/90-taskdesk-quiet.conf <<'EOF'
# Written by Taskdesk's scripts/server/harden.sh: restart services by itself, never ask, no kernel/microcode banners.
# 50-taskdesk.conf (install-server.sh) keeps Taskdesk, its gateways and its agents out of these restarts.
$nrconf{restart} = 'a';
$nrconf{kernelhints} = 0;
$nrconf{ucodehints} = 0;
EOF
  ok "needrestart quiet"
fi

step "journald, resolver, kernel limits"
write_file /etc/systemd/journald.conf.d/90-taskdesk.conf <<EOF
# Written by Taskdesk's scripts/server/harden.sh
[Journal]
SystemMaxUse=$JOURNAL_MAX
SystemMaxFileSize=200M
MaxRetentionSec=1month
EOF
if changed && systemd_up; then run systemctl restart systemd-journald; fi
ok "journald capped at $JOURNAL_MAX"
write_file /etc/systemd/resolved.conf.d/90-taskdesk.conf <<'EOF'
# Written by Taskdesk's scripts/server/harden.sh: no multicast name services on a server (no 5353/5355 listeners).
[Resolve]
MulticastDNS=no
LLMNR=no
EOF
if changed && systemd_up && systemctl is-active -q systemd-resolved; then run systemctl restart systemd-resolved; fi
ok "no mDNS/LLMNR listeners"
write_file /etc/sysctl.d/90-taskdesk.conf <<EOF
# Written by Taskdesk's scripts/server/harden.sh: watchers of many repos and worktrees (vite, vitest, tsc), swap as a
# safety net only, more file handles and memory maps (Chrome, big builds).
fs.inotify.max_user_watches = 1048576
fs.inotify.max_user_instances = 8192
fs.inotify.max_queued_events = 65536
vm.swappiness = $SWAPPINESS
vm.vfs_cache_pressure = 50
fs.file-max = 2097152
vm.max_map_count = 1048576
EOF
if changed; then run sysctl --system >/dev/null || warn "sysctl --system failed (a container?)"; fi
ok "sysctl: inotify 1M watches, swappiness $SWAPPINESS"
write_file /etc/security/limits.d/90-taskdesk.conf <<'EOF'
*    soft nofile 65536
*    hard nofile 524288
EOF
printf '[Manager]\nDefaultLimitNOFILE=65536:524288\n' | write_file /etc/systemd/system.conf.d/90-taskdesk.conf
printf '[Manager]\nDefaultLimitNOFILE=65536:524288\n' | write_file /etc/systemd/user.conf.d/90-taskdesk.conf
ok "open files 65536 (hard 524288)"

step "Swap"
SWAPFILE=/swapfile
if [ "$SWAP_GB" = 0 ]; then
  info "no swapfile (SWAP_GB=0)"
elif [ -f "$SWAPFILE" ] && [ "$(stat -c %s "$SWAPFILE")" -ge $((SWAP_GB * 1024 * 1024 * 1024)) ]; then
  ok "swapfile $SWAPFILE ($(($(stat -c %s "$SWAPFILE") / 1024 / 1024 / 1024)) GB)"
elif [ -f "$SWAPFILE" ]; then
  # Never resize a swapfile in use under a running system: that can push pages out under memory pressure.
  warn "$SWAPFILE is smaller than ${SWAP_GB} GB: left as it is (swapoff, remove it and run again to resize)"
else
  run fallocate -l "${SWAP_GB}G" "$SWAPFILE"
  run chmod 600 "$SWAPFILE"
  run mkswap "$SWAPFILE"
  run swapon -p 10 "$SWAPFILE" || warn "swapon failed (a container?)"
  ok "swapfile $SWAPFILE (${SWAP_GB} GB)"
fi
if [ -f "$SWAPFILE" ] && ! grep -qE "^$SWAPFILE\s" /etc/fstab; then
  if dry; then echo "    would add $SWAPFILE to /etc/fstab"; else echo "$SWAPFILE none swap sw,pri=10 0 0" >>/etc/fstab; fi
fi

step "SSH: keys only"
if [ "${SSH_HARDEN:-1}" != 1 ]; then
  warn "skipped (SSH_HARDEN=0)"
elif ! have sshd && [ ! -x /usr/sbin/sshd ]; then
  info "no OpenSSH server here"
else
  # Someone must be able to log in with a key afterwards: root keeps its key login, and without any key SSH stays as it is.
  keys=0
  while IFS=: read -r _ _ uid _ _ home shell; do
    { [ "$uid" = 0 ] || [ "$uid" -ge 1000 ]; } || continue
    case "$shell" in */nologin | */false) continue ;; esac
    [ -s "$home/.ssh/authorized_keys" ] && keys=$((keys + 1))
  done </etc/passwd
  ROOT_LOGIN=no
  [ -s /root/.ssh/authorized_keys ] && ROOT_LOGIN=prohibit-password
  if [ "$keys" = 0 ]; then
    SKIP_SSH=1
    warn "no account here has an SSH key, so SSH keeps passwords: add yours to /root/.ssh/authorized_keys, then run $0 again"
  fi
fi
if [ "${SKIP_SSH:-0}" != 1 ] && [ "${SSH_HARDEN:-1}" = 1 ] && { have sshd || [ -x /usr/sbin/sshd ]; }; then
  # 10- sorts before cloud-init's 50-cloud-init.conf: sshd takes the first value it reads.
  write_file /etc/ssh/sshd_config.d/10-taskdesk.conf <<EOF
# Written by Taskdesk's scripts/server/harden.sh: keys only$([ "$ROOT_LOGIN" = no ] && echo ", no root login" || echo ", root with its key only").
PermitRootLogin $ROOT_LOGIN
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
X11Forwarding no
ClientAliveInterval 30
ClientAliveCountMax 6
MaxAuthTries 4
EOF
  if changed && ! dry; then
    # Ubuntu 24.04 starts sshd per connection (ssh.socket): after a reboot /run/sshd is missing until the first
    # login, and sshd -t fails without it, which would drop this config.
    [ -d /run/sshd ] || install -d -m 0755 /run/sshd
    sshd -t || { rm -f /etc/ssh/sshd_config.d/10-taskdesk.conf; die "sshd config test failed: not applied"; }
    systemd_up && { systemctl reload ssh 2>/dev/null || systemctl restart ssh; }
  fi
  ok "sshd: keys only, root login: $ROOT_LOGIN ($keys account(s) with a key)"
fi

step "Firewall"
firewall

step "Cloud metadata"
metadata_guard "$HERE/../../deploy"

echo
if locked_down; then
  ok "done"
elif mesh_way_in; then
  echo "  Next, once a computer is connected and SSH over the Taskdesk network works (Settings › Environments › Taskdesk network):"
  echo "    sudo $0 --lockdown"
else
  echo "  Next: the Taskdesk network (sudo $HERE/mesh-first.sh); once SSH over it works:"
  echo "    sudo $0 --lockdown"
fi
