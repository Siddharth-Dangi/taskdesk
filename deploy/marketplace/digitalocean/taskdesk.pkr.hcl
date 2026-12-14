# Packer template for Taskdesk's 1-Click image in the DigitalOcean Marketplace (the layout of DigitalOcean's
# marketplace-partners repository: install at build time, then their cleanup and image check).
#
#   export DIGITALOCEAN_TOKEN=…        # a token of the team that publishes the image
#   packer init deploy/marketplace/digitalocean
#   packer build deploy/marketplace/digitalocean
#
# The image has everything installed (Taskdesk, Claude Code, Chrome, Docker, the Taskdesk network's engine) but sets up no
# network and holds no person, key or data. The first root SSH login (files/taskdesk-first-login.sh) finishes the server
# with scripts/server/mesh-first.sh (the Taskdesk network and an invite link). A droplet made with user data from
# deploy/cloud-init.yaml finishes by itself instead. README.md in this folder has the steps to submit it.

packer {
  required_plugins {
    digitalocean = {
      version = "= 1.4.1"
      source  = "github.com/digitalocean/digitalocean"
    }
  }
}

variable "taskdesk_ref" {
  type        = string
  default     = ""
  description = "Branch, tag or commit to build from (default: the newest release, else the trunk)"
}

variable "region" {
  type    = string
  default = "nyc3"
}

locals {
  stamp      = formatdate("YYYYMMDD-hhmm", timestamp())
  # DigitalOcean's marketplace-partners scripts at a fixed commit, checked by their SHA-256 before they run.
  mp_commit  = "fb9f872e7ade13b530da5ef2b7a3e7938c0f3774"
  mp_base    = "https://raw.githubusercontent.com/digitalocean/marketplace-partners/${local.mp_commit}/scripts"
  sha_clean  = "5e2fe7ce30892a26ed2731238d9f26c40ae8b1084b070ce095f3b99ab1a2cc81"
  sha_check  = "91ff2b1880439c97ccdc49554c5ed8901b89ef250c8ac5fffe52811c68abac49"
}

source "digitalocean" "taskdesk" {
  image         = "ubuntu-24-04-x64"
  region        = var.region
  size          = "s-2vcpu-4gb"
  ssh_username  = "root"
  snapshot_name = "taskdesk-${local.stamp}"
}

build {
  sources = ["source.digitalocean.taskdesk"]

  provisioner "file" {
    source      = "${path.root}/files/taskdesk-first-login.sh"
    destination = "/etc/profile.d/taskdesk-first-login.sh"
  }

  provisioner "shell" {
    environment_vars = [
      "TASKDESK_IMAGE_BUILD=1",
      "TASKDESK_REF=${var.taskdesk_ref}",
      "DEBIAN_FRONTEND=noninteractive",
    ]
    inline = [
      "cloud-init status --wait || true",
      "curl -fsSL https://taskdesk.dev/install.sh | bash",
      "chmod 0644 /etc/profile.d/taskdesk-first-login.sh",
      "printf '%s\\n' 'Taskdesk is installed. Log in as root over SSH once: it sets up the Taskdesk network and shows your invite link.' > /etc/taskdesk/motd",
      # Nothing of the build machine stays in the image: no tasks, people, sign-ins or tokens.
      "systemctl stop taskdesk taskdesk-browser || true",
      "rm -rf /srv/taskdesk/data/* /home/taskdesk/.claude/.credentials.json",
      # The system tailscaled the install stopped again may have written a machine key: no two droplets share one.
      "rm -rf /var/lib/tailscale/tailscaled.state",
      # DigitalOcean Marketplace 99-img-check.sh requires removing droplet-agent (/opt/digitalocean) and enabling ufw.
      "apt-get purge -y droplet-agent || true",
      "rm -rf /opt/digitalocean",
      "command -v ufw >/dev/null || (apt-get update -qq && apt-get install -y -qq ufw)",
      "ufw --force default deny incoming",
      "ufw --force default allow outgoing",
      "ufw --force default deny routed",
      "ufw allow 22/tcp comment 'SSH'",
      "ufw allow 443/tcp comment 'Taskdesk network (Headscale)'",
      "ufw allow 3478/udp comment 'Taskdesk network (STUN)'",
      "ufw allow 41642/udp comment 'Taskdesk network (direct connections)'",
      "ufw allow 8444/tcp comment 'Taskdesk sign-in'",
      "ufw --force enable",
    ]
  }

  provisioner "shell" {
    inline = [
      "set -e",
      "cd /tmp",
      "curl -fsSL -o 90-cleanup.sh ${local.mp_base}/90-cleanup.sh",
      "curl -fsSL -o 99-img-check.sh ${local.mp_base}/99-img-check.sh",
      "echo '${local.sha_clean}  90-cleanup.sh' | sha256sum -c -",
      "echo '${local.sha_check}  99-img-check.sh' | sha256sum -c -",
      "install -m 0755 99-img-check.sh /root/99-img-check.sh",
      "bash 90-cleanup.sh",
      # Re-truncate /var/log/*.log after 90-cleanup.sh's zero-fill so stray SSH probe lines do not warn in 99-img-check.sh.
      "find /var/log -maxdepth 1 -type f -name '*.log' -exec truncate -s 0 {} +",
      "bash /root/99-img-check.sh",
      "rm -f /root/99-img-check.sh",
    ]
  }
}
