// install-server.sh: SKIP_MESH_ENGINE=1 leaves out the tailscale package (the Taskdesk network node's engine). The old
// name SKIP_TAILSCALE=1 keeps working until 2027-03-31 (TAS-298); then remove it from install-server.sh and this test.
// Runs the script's `compat:mesh-engine` block for real in bash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const sh = fs.readFileSync(new URL('./install-server.sh', import.meta.url), 'utf8');
const block = sh.slice(sh.indexOf('# compat:mesh-engine ('), sh.indexOf('# compat:mesh-engine end'));

function skipped(env) {
  assert.ok(block.includes('mesh_engine_skipped()'), 'the compat block is in install-server.sh');
  const r = spawnSync('bash', ['-c', `set -euo pipefail\n${block}\nif mesh_engine_skipped; then echo yes; else echo no; fi`], {
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() === 'yes';
}

test('SKIP_MESH_ENGINE=1 skips the engine; nothing set installs it', () => {
  assert.equal(skipped({ SKIP_MESH_ENGINE: '1' }), true);
  assert.equal(skipped({}), false);
  assert.equal(skipped({ SKIP_MESH_ENGINE: '0' }), false);
});

test('the old SKIP_TAILSCALE=1 still skips it until 2027-03-31, not after', () => {
  assert.equal(skipped({ SKIP_TAILSCALE: '1', TASKDESK_COMPAT_TODAY: '20261214' }), true);
  assert.equal(skipped({ SKIP_TAILSCALE: '1', TASKDESK_COMPAT_TODAY: '20270331' }), true);
  assert.equal(skipped({ SKIP_TAILSCALE: '1', TASKDESK_COMPAT_TODAY: '20270401' }), false);
  assert.equal(skipped({ SKIP_TAILSCALE: '0', TASKDESK_COMPAT_TODAY: '20261214' }), false);
});

test('the engine step never signs in, never prints tailscale up/serve, and leaves a tailscaled that was there alone', () => {
  for (const bad of ['tailscale up', 'tailscale serve', 'tailscale set', 'serve reset', 'scripts/server/tailnet.sh', '"${SKIP_TAILSCALE:-0}" != 1']) {
    assert.ok(!sh.includes(bad), bad);
  }
  // Only a package this run installed (TS_NEW apt or script) has its auto-started system tailscaled stopped again.
  assert.match(sh, /if \[ "\$TS_NEW" != 0 \] && systemd_up; then systemctl disable --now tailscaled/);
  assert.equal((sh.match(/systemctl [a-z -]*tailscaled/g) ?? []).length, 1);
});
