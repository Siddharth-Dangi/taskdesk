#!/usr/bin/env bash
# A code for the Taskdesk phone app (iPhone and Android): the phone joins the server's Taskdesk network with it
# (docs/mesh.md), the only way a phone reaches Taskdesk (TAS-298; no Tailscale address or taskdesk://pair link any
# more). On a server it runs `taskdesk-join [person]` (an invite link with a QR code, one device, 30 minutes; scan it
# on the phone app's pairing screen). The phone app needs a Taskdesk server: on a computer without one there is no code.
# The easier way: Settings › Environments › Taskdesk network › Add a phone, on a device that is in already.
#
#   sudo /srv/taskdesk/app/scripts/mobile-pair.sh [person]
set -euo pipefail
JOIN=/usr/local/sbin/taskdesk-join
if [ "$(uname)" != Linux ] || [ ! -x "$JOIN" ]; then
  echo "The phone app needs a Taskdesk server: make a phone code in Settings › Environments › Taskdesk network on a device that is in already." >&2
  exit 1
fi
exec "$JOIN" "$@"
