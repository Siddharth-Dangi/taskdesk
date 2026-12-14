# Taskdesk 1-Click image for the DigitalOcean Marketplace

This folder builds the image behind a "Create Taskdesk Droplet" button in the DigitalOcean Marketplace. Until it is
listed there, [docs/deploy.md](../../../docs/deploy.md) gives the same result with a plain Ubuntu droplet and
[deploy/cloud-init.yaml](../../cloud-init.yaml).

## What the image is

- Ubuntu 24.04 with everything `scripts/bootstrap.sh` installs (`TASKDESK_IMAGE_BUILD=1`): Taskdesk in
  `/srv/taskdesk/app` from the clone `/opt/taskdesk-deploy`, Node, Claude Code, Google Chrome for the server browser,
  Docker, the engine of the Taskdesk network's server node (the `tailscale` package, never signed in or started as a
  system service), the multiplayer wrapper.
- No network, person, key, task or sign-in. DigitalOcean's `90-cleanup.sh` and `99-img-check.sh` run last (fetched at
  a fixed commit and checked by SHA-256 in `taskdesk.pkr.hcl`).
- `files/taskdesk-first-login.sh` goes to `/etc/profile.d/`: the first interactive root login runs
  `scripts/server/mesh-first.sh`, which sets up the Taskdesk network (docs/mesh.md: no account needed), makes the
  first person (admin) and prints an invite link with a QR code for the desktop app (a computer code; the phone app gets
  its own code afterwards in Settings › Environments › Taskdesk network › Add a phone). A droplet created
  with user data from `deploy/cloud-init.yaml` finishes by itself without a login.

## Build

```bash
export DIGITALOCEAN_TOKEN=…   # a write token of the team that publishes the image (never commit it)
packer init deploy/marketplace/digitalocean
packer build deploy/marketplace/digitalocean
# packer build -var taskdesk_ref=<tag> deploy/marketplace/digitalocean   # a given release
```

It makes a snapshot `taskdesk-<date>` in that team. Try it before submitting: create a droplet from the snapshot,
SSH in as root, connect with the invite link it prints.

## Submit

1. Sign up as a vendor: https://marketplace.digitalocean.com/vendors (a company account).
2. In the vendor portal: a new 1-Click App, the snapshot from above, category "Developer Tools".
3. The listing: name Taskdesk, the website (https://taskdesk.dev/), support link (GitHub issues),
   the "Getting started" text below, the minimum size `s-2vcpu-4gb` and the recommended `s-4vcpu-8gb`.
4. Each new release: build again and upload the new snapshot as a new version.

Getting started text for the listing:

> SSH into your droplet as root. Taskdesk sets up its own private network for your devices (no account needed) and
> prints an invite link with a QR code. Install the Taskdesk desktop app (Mac, Windows, Linux), paste the code, and you
> are in as the server's admin: the welcome tour connects your model account (Claude, Codex, OpenRouter, ...) and the
> rest. Your phone then gets its own code on that computer: Settings › Environments › Taskdesk network › Add a phone. A new code any time: `sudo taskdesk-join`. Nothing of Taskdesk is on the public
> internet but its network's own coordination server and SSH.
