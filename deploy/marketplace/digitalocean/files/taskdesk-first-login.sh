# shellcheck shell=bash
# Taskdesk's 1-Click image: the first interactive root login finishes the setup and makes you the first person: the
# Taskdesk network (no account needed: scripts/server/mesh-first.sh) and your invite link. Done once: after that this
# file does nothing. Written by the image build (deploy/marketplace/digitalocean); delete it to never be asked.
if [ "$(id -u)" = 0 ] && [ -t 0 ] && [ -t 1 ] && [ ! -f /srv/taskdesk/data/people.json ] \
  && [ -x /opt/taskdesk-deploy/scripts/server/mesh-first.sh ] && ! pgrep -f taskdesk-deploy/scripts/bootstrap.sh >/dev/null; then
  echo
  echo "Welcome to Taskdesk. One step left: its own private network for your devices (about a minute)."
  echo "At the end you get an invite link for the desktop app on a computer (your phone gets its own code there). Ctrl-C skips it for now."
  echo
  /opt/taskdesk-deploy/scripts/server/mesh-first.sh || echo "Not finished. Run it again: sudo /opt/taskdesk-deploy/scripts/server/mesh-first.sh"
fi
