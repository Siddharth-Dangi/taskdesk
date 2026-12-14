# Security policy

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting instead: on the repository's **Security** tab choose **Report a vulnerability**. The report is visible to the maintainers only. If you cannot use GitHub, email [security@taskdesk.dev](mailto:security@taskdesk.dev).

Include what you found, how to reproduce it and what an attacker could do with it. We aim to answer within three working days and will keep you informed until the fix is released. We are happy to credit you in the release notes if you wish.

## How Taskdesk is meant to be run

Taskdesk runs AI agents with full access to the computer or server they run on: sessions use Claude Code's bypass-permissions mode, so an agent can read and change files and run commands as your user. Run it only on a machine and with accounts you trust it with. The security boundary we defend is everything around that:

- The HTTP API listens on `127.0.0.1` only and accepts only requests with the right `Host` header and an `x-taskdesk` header, so web pages cannot call it.
- On a server (`TASKDESK_MODE=server`) the web UI and API are reached only through the server's Taskdesk network node (a userspace `tailscaled` against the server's own Headscale, [docs/mesh.md](docs/mesh.md)): its `serve` forwards to a unix socket (0600) and names the person as `<id>@taskdesk.invalid`; no other login counts, and client-sent `Tailscale-*` headers are dropped. For a request that starts on the server itself serve names the node's owner, so such a request (no `X-Forwarded-For` from serve, or one of the server's own addresses) acts as nobody and gets 403: no local Unix user, container, install script or another person's agent can act as a person. Agents reach Taskdesk only through their chat's MCP endpoint on `127.0.0.1` (a token per chat), the service's own scripts through `TASKDESK_ADMIN_SOCKET` (0600; a connection an agent opens counts as the agent's there, also when agents run as the service's user, [docs/local-callers.md](docs/local-callers.md)). The one exception is `/oauth/cb/`, where a connector sign-in in the server browser comes back; the sign-in's state, checked by the person's taskdesk, is the credential there.
- The phone listener (iPhone and Android) runs only on a server, on `127.0.0.1` behind the server's Taskdesk network node (a computer without a server has none: the phone app needs a Taskdesk server); it needs a bearer token (`~/.taskdesk/mobile-token`, one per person on a shared server) and allows a fixed list of calls (no terminals, commands, accounts or settings).
- Keys stay in the macOS Keychain (on a server: `/etc/taskdesk/env`, root only). Taskdesk stores only their names and never puts a key into a session's environment, a chat event or an API response.

A way around any of these is a vulnerability. Things an agent does because you or a prompt told it to are not, unless Taskdesk makes them possible where it should not.

## Scope

The code in this repository. Problems in Claude Code, the Claude Agent SDK, Codex or other providers belong with those projects, unless Taskdesk uses them in an unsafe way.

## Supported versions

Fixes land on `master` and reach the `stable` channel with the next release (a security fix the same day, see
[docs/RELEASING.md](docs/RELEASING.md), "Hotfix"); there are no maintained release branches.
