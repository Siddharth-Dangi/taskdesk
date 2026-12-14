#!/usr/bin/env bash
# Run on a team Mac (as the signed-in user) to register it as a CI runner for iOS (README.md); then, once with the
# person's password, mac-root-setup.sh moves it to its own user. Usage:
#   scripts/mac-runners/mac-setup.sh <name>   with the registration token on stdin
# Needs Xcode (with the iOS simulator) and Homebrew. Installs into ~/ci-runner: the runner (pinned, hash checked),
# a job guard and a gate (launchd, every 2 min: runs only on AC power with >= 15% free memory, never stops mid-job).
set -euo pipefail
name="${1:?name}"
ver=2.338.2; sha=25a065af409ffa317ab4d5a3b614dd15fc9c40f2172bc1b35a1b1258e919a388
read -r token
dir="$HOME/ci-runner"; mkdir -p "$dir"; cd "$dir"
if [ ! -f config.sh ]; then
  curl -sSL -o r.tgz "https://github.com/actions/runner/releases/download/v$ver/actions-runner-osx-arm64-$ver.tar.gz"
  echo "$sha  r.tgz" | shasum -a 256 -c -; tar xzf r.tgz; rm r.tgz
fi
cat > job-guard.sh <<'EOF'
#!/bin/bash
# Runs before every job. Only ios.yml from master of taskdeskdev/taskdesk may run here: never code from a PR
# or an unreviewed branch (push to master, a manual or scheduled run of master).
case "$GITHUB_EVENT_NAME" in push|workflow_dispatch|schedule) ;; *) echo "job-guard: event $GITHUB_EVENT_NAME not allowed on this Mac"; exit 1;; esac
[ "$GITHUB_REF" = refs/heads/master ] || { echo "job-guard: ref $GITHUB_REF not allowed"; exit 1; }
[ "$GITHUB_WORKFLOW_REF" = "taskdeskdev/taskdesk/.github/workflows/ios.yml@refs/heads/master" ] || { echo "job-guard: workflow $GITHUB_WORKFLOW_REF not allowed"; exit 1; }
echo "job-guard: ok ($GITHUB_EVENT_NAME $GITHUB_WORKFLOW_REF)"
EOF
cat > gate.sh <<'EOF'
#!/bin/bash
# Every 2 min (launchd): the runner runs on AC power with enough free memory and Xcode with an iOS simulator; off on battery or low memory,
# but never while a job runs (Runner.Worker alive).
cd "$HOME/ci-runner"
LABEL=$(ls ~/Library/LaunchAgents | grep -m1 '^actions.runner\..*\.plist$' | sed 's/\.plist$//')
[ -z "$LABEL" ] && exit 0
ac=0; pmset -g batt | head -1 | grep -q "AC Power" && ac=1
free=$(memory_pressure | awk -F': ' '/free percentage/{gsub("%","",$2);print $2}')
busy=0; pgrep -f Runner.Worker >/dev/null && busy=1
up=0; launchctl list | grep -q "$LABEL" && up=1
xcode=0; ls -d /Applications/Xcode*.app >/dev/null 2>&1 && xcrun simctl list runtimes 2>/dev/null | grep -q "^iOS" && xcode=1
want=0; [ $ac = 1 ] && [ $xcode = 1 ] && [ "${free:-0}" -ge 15 ] && want=1
if [ $want = 1 ] && [ $up = 0 ]; then launchctl load -w ~/Library/LaunchAgents/$LABEL.plist; echo "$(date) start ac=$ac free=$free"; fi
if [ $want = 0 ] && [ $up = 1 ] && [ $busy = 0 ]; then launchctl unload ~/Library/LaunchAgents/$LABEL.plist; echo "$(date) stop ac=$ac free=$free"; fi
exit 0
EOF
chmod 755 job-guard.sh gate.sh
cat > .env <<EOF
ACTIONS_RUNNER_HOOK_JOB_STARTED=$dir/job-guard.sh
SHOTS_PORT=5282
LANG=en_US.UTF-8
EOF
./config.sh --unattended --url https://github.com/taskdeskdev/taskdesk --token "$token" --name "$name" \
  --labels "td-mac,td-mac-$name" --work _work --replace
./svc.sh install && ./svc.sh start
P="$HOME/Library/LaunchAgents/dev.taskdesk.ci-runner-gate.plist"
cat > "$P" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>dev.taskdesk.ci-runner-gate</string>
<key>ProgramArguments</key><array><string>$dir/gate.sh</string></array>
<key>StartInterval</key><integer>120</integer>
<key>RunAtLoad</key><true/>
<key>StandardOutPath</key><string>$dir/gate.log</string>
<key>StandardErrorPath</key><string>$dir/gate.log</string>
</dict></plist>
EOF
launchctl unload "$P" 2>/dev/null || true; launchctl load -w "$P"
echo "runner $name installed"
