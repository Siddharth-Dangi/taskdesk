// scripts/doctor-server.sh: the Taskdesk network (docs/mesh.md) is the server's only way in (TAS-298): its section is
// required, a missing one is bad, and there is no Tailscale section or transition warning any more.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const file = new URL('./doctor-server.sh', import.meta.url);
const sh = fs.readFileSync(file, 'utf8');

test('doctor-server.sh: valid bash, the Taskdesk network section is required', () => {
  execFileSync('bash', ['-n', file.pathname]);
  const mesh = sh.indexOf('echo "Taskdesk network"');
  assert.ok(mesh > 0);
  for (const k of ['taskdesk-headscale', 'taskdesk-mesh', '/run/taskdesk-mesh/tailscaled.sock', '.TCP["22"].TCPForward']) assert.ok(sh.includes(k), k);
  // The section runs always (not only when the network is set up), and a server without it is bad.
  const part = sh.slice(mesh, sh.indexOf('echo "Sockets"'));
  assert.match(part, /if \[ -z "\$MESH_CONTROL" \]; then\n\s+bad "not set up: no device can reach this server/);
  assert.ok(sh.lastIndexOf('if [ -n "$MESH_CONTROL" ]; then\n  echo "Taskdesk network"') < 0, 'not behind the network being set up');
});

test('doctor-server.sh: no Tailscale section, no transition warning, listening addresses loopback only', () => {
  assert.ok(!sh.includes('echo "Tailscale"'));
  assert.doesNotMatch(sh, /Taskdesk stops supporting Tailscale|tailscale serve status|tailscale up|tailscale ip -4 (>|2)/);
  assert.match(sh, /ok "Taskdesk and Chrome listen on loopback only"/);
  assert.doesNotMatch(sh, /Tailscale address/);
});
