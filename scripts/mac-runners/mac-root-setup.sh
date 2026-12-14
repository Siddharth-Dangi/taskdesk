#!/usr/bin/env bash
# Second step on a team Mac, once, with the person's password (README.md):
#   sudo bash scripts/mac-runners/mac-root-setup.sh
# After mac-setup.sh (runner registered in ~/ci-runner) and with Xcode in /Applications/Xcode-<version>.app.
#  1. Xcode: select it, accept the license, first launch, the iOS simulator.
#  2. A standard user `tdci` (hidden, no login, no access to the person's files) runs the jobs.
#  3. The runner moves to /usr/local/td-ci, owned by root: a job cannot change the guard, the gate or the runner.
#     Only _work and _diag belong to tdci. Runner and gate are LaunchDaemons.
set -euo pipefail
trap 'echo "mac-root-setup: failed at line $LINENO" >&2' ERR
[ "$(id -u)" = 0 ] || { echo "run with sudo" >&2; exit 1; }
owner="${SUDO_USER:?run with sudo from the account of the person}"
src="/Users/$owner/ci-runner"
dst=/usr/local/td-ci
xcode="$(ls -d /Applications/Xcode-*.app /Applications/Xcode.app 2>/dev/null | head -1 || true)"
[ -n "$xcode" ] || { echo "no Xcode in /Applications" >&2; exit 1; }
[ -f "$src/.runner" ] || [ -f "$dst/runner/.runner" ] || { echo "no registered runner in $src (mac-setup.sh first)" >&2; exit 1; }

echo "== 1/3 Xcode: $xcode"
xcode-select -s "$xcode/Contents/Developer"
xcodebuild -license accept
xcodebuild -runFirstLaunch
xcrun simctl list runtimes | grep -q '^iOS' || xcodebuild -downloadPlatform iOS

echo "== 2/3 user tdci"
if ! id tdci >/dev/null 2>&1; then
  sysadminctl -addUser tdci -fullName "Taskdesk CI" -password "$(openssl rand -base64 30)" -home /Users/tdci
  createhomedir -c -u tdci >/dev/null
  dscl . create /Users/tdci IsHidden 1
fi
chmod 700 "/Users/$owner"   # the person's home: closed to other users (tdci)

echo "== 3/3 runner as root-owned LaunchDaemon"
uid="$(id -u "$owner")"
runner_plist=''
for p in "/Users/$owner/Library/LaunchAgents"/actions.runner.*.plist; do
  if [ -f "$p" ]; then runner_plist="${p##*/}"; break; fi
done
for l in "$runner_plist" dev.taskdesk.ci-runner-gate.plist; do
  [ -n "$l" ] && [ -f "/Users/$owner/Library/LaunchAgents/$l" ] || continue
  launchctl bootout "gui/$uid" "/Users/$owner/Library/LaunchAgents/$l" 2>/dev/null || true
  rm -f "/Users/$owner/Library/LaunchAgents/$l"
done
mkdir -p "$dst"
if [ -d "$src" ]; then rm -rf "$dst/runner"; mv "$src" "$dst/runner"; fi
r="$dst/runner"
rm -f "$r/.service" "$r/runsvc.sh" "$r/gate.sh" "$r/gate.log"
# The runner must not update itself into root-owned files; a new version comes with this script.
/usr/bin/python3 - "$r/.runner" <<'PY'
import json, sys
p = sys.argv[1]; raw = open(p, encoding='utf-8-sig').read(); d = json.loads(raw)
d['disableUpdate'] = True
open(p, 'w', encoding='utf-8').write(json.dumps(d, indent=2))
PY
cat > "$r/job-guard.sh" <<'EOF'
#!/bin/bash
# Runs before every job. Only ios.yml from master of taskdeskdev/taskdesk may run here: never code from a PR
# or an unreviewed branch (push to master, a manual or scheduled run of master).
case "$GITHUB_EVENT_NAME" in push|workflow_dispatch|schedule) ;; *) echo "job-guard: event $GITHUB_EVENT_NAME not allowed on this Mac"; exit 1;; esac
[ "$GITHUB_REF" = refs/heads/master ] || { echo "job-guard: ref $GITHUB_REF not allowed"; exit 1; }
[ "$GITHUB_WORKFLOW_REF" = "taskdeskdev/taskdesk/.github/workflows/ios.yml@refs/heads/master" ] || { echo "job-guard: workflow $GITHUB_WORKFLOW_REF not allowed"; exit 1; }
echo "job-guard: ok ($GITHUB_EVENT_NAME $GITHUB_WORKFLOW_REF)"
EOF
cat > "$r/job-done.sh" <<'EOF'
#!/bin/bash
# After every job: no simulator, no Taskdesk server left running.
xcrun simctl shutdown all 2>/dev/null || true
pkill -u "$(id -u)" -f 'TASKDESK_MODE=server|node .*server/' 2>/dev/null || true
exit 0
EOF
cat > "$r/.env" <<EOF
ACTIONS_RUNNER_HOOK_JOB_STARTED=$r/job-guard.sh
ACTIONS_RUNNER_HOOK_JOB_COMPLETED=$r/job-done.sh
SHOTS_PORT=5282
LANG=en_US.UTF-8
PATH=/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
EOF
chown -R root:wheel "$dst"; chmod -R go-w "$dst"
chmod 755 "$r/job-guard.sh" "$r/job-done.sh"
chown root:staff "$r/.runner" "$r/.credentials" "$r/.credentials_rsaparams"
chmod 640 "$r/.runner" "$r/.credentials" "$r/.credentials_rsaparams"
mkdir -p "$r/_work" "$r/_diag"; chown -R tdci:staff "$r/_work" "$r/_diag"

cat > "$dst/gate.sh" <<'EOF'
#!/bin/bash
# Every 2 min (root LaunchDaemon): the runner runs on AC power, with >= 15% free memory and Xcode with an iOS
# simulator; else it stops, but never while a job runs (Runner.Worker alive).
J=dev.taskdesk.ci-runner; P=/Library/LaunchDaemons/$J.plist
ac=0; pmset -g batt | head -1 | grep -q "AC Power" && ac=1
free=$(memory_pressure | awk -F': ' '/free percentage/{gsub("%","",$2);print $2}')
xcode=0; xcrun simctl list runtimes 2>/dev/null | grep -q '^iOS' && xcode=1
busy=0; pgrep -f Runner.Worker >/dev/null && busy=1
up=0; launchctl print system/$J >/dev/null 2>&1 && up=1
want=0; [ $ac = 1 ] && [ $xcode = 1 ] && [ "${free:-0}" -ge 15 ] && want=1
if [ $want = 1 ] && [ $up = 0 ]; then launchctl bootstrap system $P; echo "$(date) start ac=$ac free=$free"; fi
if [ $want = 0 ] && [ $up = 1 ] && [ $busy = 0 ]; then launchctl bootout system/$J; echo "$(date) stop ac=$ac free=$free xcode=$xcode"; fi
exit 0
EOF
chmod 755 "$dst/gate.sh"

cat > /Library/LaunchDaemons/dev.taskdesk.ci-runner.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>dev.taskdesk.ci-runner</string>
<key>UserName</key><string>tdci</string>
<key>GroupName</key><string>staff</string>
<key>ProgramArguments</key><array><string>$r/bin/runsvc.sh</string></array>
<key>WorkingDirectory</key><string>$r</string>
<key>EnvironmentVariables</key><dict><key>HOME</key><string>/Users/tdci</string></dict>
<key>SessionCreate</key><true/>
<key>KeepAlive</key><true/>
<key>ProcessType</key><string>Interactive</string>
<key>StandardOutPath</key><string>/Users/tdci/runner.log</string>
<key>StandardErrorPath</key><string>/Users/tdci/runner.log</string>
</dict></plist>
EOF
cat > /Library/LaunchDaemons/dev.taskdesk.ci-runner-gate.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>dev.taskdesk.ci-runner-gate</string>
<key>ProgramArguments</key><array><string>$dst/gate.sh</string></array>
<key>StartInterval</key><integer>120</integer>
<key>RunAtLoad</key><true/>
<key>StandardOutPath</key><string>$dst/gate.log</string>
<key>StandardErrorPath</key><string>$dst/gate.log</string>
</dict></plist>
EOF
chmod 644 /Library/LaunchDaemons/dev.taskdesk.ci-runner*.plist
launchctl bootout system/dev.taskdesk.ci-runner 2>/dev/null || true
launchctl bootout system/dev.taskdesk.ci-runner-gate 2>/dev/null || true
launchctl bootstrap system /Library/LaunchDaemons/dev.taskdesk.ci-runner-gate.plist
sleep 5
cat "$dst/gate.log" 2>/dev/null | tail -2
launchctl print system/dev.taskdesk.ci-runner 2>/dev/null | grep -E '^\s*state' || echo "runner not running (gate: no AC power, low memory or no simulator)"
echo "done"
