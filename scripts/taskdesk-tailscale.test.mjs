import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const SHIM = path.resolve('scripts/server/taskdesk-tailscale');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-ts-shim-'));
const binDir = path.join(dir, 'bin');
const logFile = path.join(dir, 'calls.log');
fs.mkdirSync(binDir);

// Fake `tailscale` binary that records every invocation and responds according to env fixtures.
const fakeTailscale = path.join(binDir, 'tailscale');
fs.writeFileSync(
  fakeTailscale,
  `#!/bin/sh
echo "$*" >> "$FAKE_TS_LOG"
sock=""
for arg in "$@"; do
  case "$arg" in
    --socket=*) sock="\${arg#--socket=}" ;;
  esac
done
if [ "$sock" = "$FAKE_MESH_SOCK" ]; then
  net="mesh"
elif [ "$sock" = "$FAKE_SYS_SOCK" ]; then
  net="sys"
else
  net="plain"
fi
cmd=""
for arg in "$@"; do
  case "$arg" in
    --socket=*) ;;
    *) cmd="$arg"; break ;;
  esac
done
case "$cmd" in
  whois)
    if [ "$net" = "mesh" ] && [ -n "$FAKE_MESH_WHOIS" ]; then printf '%s\\n' "$FAKE_MESH_WHOIS"; exit 0; fi
    if [ "$net" = "sys" ] && [ -n "$FAKE_SYS_WHOIS" ]; then printf '%s\\n' "$FAKE_SYS_WHOIS"; exit 0; fi
    exit 1 ;;
  status)
    if [ "$net" = "sys" ] && [ "$FAKE_SYS_UP" = "1" ]; then echo "sys-ok"; exit 0; fi
    if [ "$net" = "mesh" ]; then echo "mesh-ok"; exit 0; fi
    exit 1 ;;
  ip)
    echo "$net-ip"
    exit 0 ;;
esac
exit 1
`,
  { mode: 0o755 },
);

const servers = [];
async function makeUnixSocket(name) {
  const p = path.join(dir, name);
  const srv = net.createServer();
  await new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(p, resolve);
  });
  servers.push(srv);
  return p;
}

after(() => {
  for (const s of servers) s.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

function runShim(args, extraEnv = {}) {
  fs.writeFileSync(logFile, '');
  const meshSock = extraEnv.TASKDESK_MESH_TAILSCALE_SOCKET ?? '/run/taskdesk-mesh/tailscaled.sock';
  const sysSock = extraEnv.TASKDESK_SYSTEM_TAILSCALE_SOCKET ?? path.join(dir, 'missing-sys.sock');
  const res = spawnSync(SHIM, args, {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH ?? ''}`,
      FAKE_TS_LOG: logFile,
      FAKE_MESH_SOCK: meshSock,
      FAKE_SYS_SOCK: sysSock,
      TASKDESK_MESH_TAILSCALE_SOCKET: meshSock,
      TASKDESK_SYSTEM_TAILSCALE_SOCKET: sysSock,
      ...extraEnv,
    },
  });
  const calls = fs.readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean);
  return { ...res, calls };
}

test('whois asks only the Taskdesk network node', () => {
  const r = runShim(['whois', '--json', '100.64.0.10'], {
    FAKE_MESH_WHOIS: '{"Node":{"ID":1}}',
    FAKE_SYS_WHOIS: '{"Node":{"ID":2}}',
  });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), '{"Node":{"ID":1}}');
  assert.equal(r.calls.length, 1);
  assert.match(r.calls[0], /^--socket=\/run\/taskdesk-mesh\/tailscaled\.sock whois/);
});

test('other commands go to the Taskdesk network node too', () => {
  const r = runShim(['ip', '-4'], { FAKE_SYS_UP: '1' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), 'mesh-ip');
  assert.equal(r.calls.length, 1);
  assert.match(r.calls[0], /^--socket=\/run\/taskdesk-mesh\/tailscaled\.sock ip -4$/);
});

// A system Tailscale up on the same machine (used for anything else) is never asked: an address only it knows names
// no one of this server, and a running system daemon never takes over the other commands.
test('a running system Tailscale is never asked: whois of an address only it knows fails closed', async () => {
  const sysSock = await makeUnixSocket('sys-only.sock');
  const r = runShim(['whois', '--json', '100.64.0.11'], {
    TASKDESK_SYSTEM_TAILSCALE_SOCKET: sysSock,
    FAKE_SYS_WHOIS: '{"Node":{"ID":2}}',
    FAKE_SYS_UP: '1',
  });
  assert.equal(r.status, 1);
  assert.equal(r.stdout.trim(), '');
  assert.equal(r.calls.length, 1);
  assert.ok(!r.calls.some((c) => c.includes(sysSock)), 'the system socket is never used');
});

test('a running system Tailscale does not take over other commands', async () => {
  const sysSock = await makeUnixSocket('sys-up.sock');
  const r = runShim(['ip', '-4'], { TASKDESK_SYSTEM_TAILSCALE_SOCKET: sysSock, FAKE_SYS_UP: '1' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), 'mesh-ip');
  assert.deepEqual(r.calls, ['--socket=/run/taskdesk-mesh/tailscaled.sock ip -4']);
});
