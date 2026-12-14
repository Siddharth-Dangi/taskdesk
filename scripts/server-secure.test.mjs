// The port audit and status of the server's security hardening (scripts/server/secure.mjs), and the root script's
// request handling (scripts/server/secure.sh), without root: only the pure parts and the script's text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { audit, parseSs, parseUfw, statusOf, updatesOn } from './server/secure.mjs';
import { parseSecurity } from '../server/serversecurity.ts';

const SS = `tcp   LISTEN 0      4096         0.0.0.0:22         0.0.0.0:*    users:(("sshd",pid=812,fd=3))
tcp   LISTEN 0      4096            [::]:22            [::]:*    users:(("sshd",pid=812,fd=4))
tcp   LISTEN 0      511        127.0.0.1:5270       0.0.0.0:*    users:(("node",pid=900,fd=20))
tcp   LISTEN 0      4096       100.64.0.12:44123     0.0.0.0:*    users:(("tailscaled",pid=77,fd=9))
tcp   LISTEN 0      4096               *:443              *:*    users:(("headscale",pid=55,fd=7))
udp   UNCONN 0      0                  *:3478             *:*    users:(("headscale",pid=55,fd=8))
udp   UNCONN 0      0      127.0.0.53%lo:53         0.0.0.0:*    users:(("systemd-resolve",pid=5,fd=13))
udp   UNCONN 0      0     [fe80::1%eth0]:546          [::]:*
tcp   LISTEN 0      128          0.0.0.0:6379       0.0.0.0:*    users:(("redis-server",pid=4,fd=6))`;

const UFW = `Status: active

To                         Action      From
--                         ------      ----
22/tcp                     ALLOW       Anywhere                   # ssh
443/tcp                    ALLOW       Anywhere                   # Taskdesk network (Headscale)
3478/udp                   ALLOW       Anywhere
60000:61000/udp            ALLOW       Anywhere
Anywhere on tailscale0     ALLOW       Anywhere                   # tailnet
22/tcp (v6)                ALLOW       Anywhere (v6)              # ssh
5000/tcp                   DENY        Anywhere
`;

test('parseSs reads protocol, address, port and program; brackets and %interface go', () => {
  const s = parseSs(SS);
  assert.equal(s.length, 9);
  assert.deepEqual(s[0], { proto: 'tcp', addr: '0.0.0.0', port: 22, what: 'sshd' });
  assert.deepEqual(s[1], { proto: 'tcp', addr: '::', port: 22, what: 'sshd' });
  assert.deepEqual(s[6], { proto: 'udp', addr: '127.0.0.53', port: 53, what: 'systemd-resolve' });
  assert.deepEqual(s[7], { proto: 'udp', addr: 'fe80::1', port: 546 });
});

test('parseUfw: active, ALLOW rules from anywhere, ranges, interfaces; DENY ignored', () => {
  const u = parseUfw(UFW);
  assert.equal(u.active, true);
  assert.deepEqual(u.allow, [
    { proto: 'tcp', from: 22, to: 22, iface: null },
    { proto: 'tcp', from: 443, to: 443, iface: null },
    { proto: 'udp', from: 3478, to: 3478, iface: null },
    { proto: 'udp', from: 60000, to: 61000, iface: null },
    { proto: null, from: 1, to: 65535, iface: 'tailscale0' },
    { proto: 'tcp', from: 22, to: 22, iface: null },
  ]);
  assert.equal(parseUfw('Status: inactive').active, false);
});

test('audit: open, blocked and private, one row per port, open first', () => {
  const rows = audit(parseSs(SS), parseUfw(UFW));
  const by = Object.fromEntries(rows.map((r) => [`${r.port}/${r.proto}`, r.exposure]));
  assert.equal(by['22/tcp'], 'open');
  assert.equal(by['443/tcp'], 'open');
  assert.equal(by['3478/udp'], 'open');
  assert.equal(by['6379/tcp'], 'private'); // a system Tailscale's tailscale0 rule (Taskdesk leaves it as it is) is the only one that matches: private network only
  assert.equal(by['5270/tcp'], 'private');
  assert.equal(by['44123/tcp'], 'private');
  assert.equal(by['53/udp'], 'private');
  assert.equal(rows.filter((r) => r.port === 22).length, 1);
  assert.deepEqual(rows.slice(0, 3).map((r) => r.exposure), ['open', 'open', 'open']);
  // Without that rule, redis on all addresses is blocked; with the firewall off it is open.
  const noTail = parseUfw(UFW.replace(/^Anywhere on tailscale0.*$/m, ''));
  assert.equal(audit(parseSs(SS), noTail).find((r) => r.port === 6379).exposure, 'blocked');
  assert.equal(audit(parseSs(SS), { active: false, allow: [] }).find((r) => r.port === 6379).exposure, 'open');
});

test('status file: what secure.sh writes is what the service reads', () => {
  const read = { sockets: parseSs(SS), ufw: parseUfw(UFW), updates: updatesOn('APT::Periodic::Unattended-Upgrade "1";'), fail2ban: true };
  const st = statusOf({ state: 'done', action: 'apply', message: 'Firewall on', network: 'mesh', ssh: 'public', 'revert-at': '0', hardened: '1' }, read);
  const back = parseSecurity(JSON.stringify(st));
  assert.equal(back.installed, true);
  assert.equal(back.state, 'done');
  assert.equal(back.action, 'apply');
  assert.equal(back.network, 'mesh');
  assert.equal(back.ssh, 'public');
  assert.equal(back.firewall, true);
  assert.equal(back.updates, true);
  assert.equal(back.fail2ban, true);
  assert.equal(back.hardened, true);
  assert.equal(back.revertAt, undefined);
  assert.equal(back.ports.length, st.ports.length);
  assert.equal(updatesOn('APT::Periodic::Unattended-Upgrade "0";'), false);
});

test('secure.sh: only the known words, never follows a link, closes SSH only over the Taskdesk network after the check, with a timer back', () => {
  const sh = fs.readFileSync(new URL('./server/secure.sh', import.meta.url), 'utf8');
  assert.match(sh, /ACTIONS="check apply apply-close-ssh undo confirm"/);
  assert.match(sh, /INTERNAL="revert"/);
  // The request: never through a link (the file or the folder), one short word, no blocking on a fifo; never `revert`.
  assert.match(sh, /\[ ! -L "\$DATA\/security" \]/);
  assert.match(sh, /dd if="\$REQ" iflag=nofollow,nonblock bs=32 count=1/);
  assert.match(sh, /case " \$ACTIONS " in \*" \$ACTION "\*\) ;; \*\) die/);
  // close: private way in first, the backup and the timer before harden.sh --lockdown; the check after it never disarms.
  const close = sh.slice(sh.indexOf('        mesh)'), sh.indexOf('*) msg='));
  const order = ['private_way_in ||', 'backup_firewall', 'arm_revert', 'harden.sh" --lockdown', 'if private_way_in'].map((k) => close.indexOf(k));
  assert.ok(order.every((n, i) => n >= 0 && (i === 0 || n > order[i - 1])), `order ${order}`);
  assert.ok(close.lastIndexOf('disarm_revert') < close.indexOf('if private_way_in'), 'only a failed lockdown disarms here');
  assert.match(sh, /on-active=10min/);
  assert.match(sh, /reset-failed "\$REVERT_UNIT\.timer"/);
  assert.match(sh, /secure\.sh" revert/);
  // revert: a Taskdesk network login keeps it closed, else public SSH and the firewall backup come back.
  const revert = sh.slice(sh.indexOf('  revert)'), sh.indexOf('  apply | apply-close-ssh)'));
  assert.match(revert, /if private_login; then/);
  assert.match(revert, /open_again/);
  assert.match(sh, /cp -a "\$STATE_DIR\/ufw-backup" \/etc\/ufw\.taskdesk-new/);
  assert.ok(sh.includes("'Accepted [a-z/-]+ for [^ ]+ from (127\\.0\\.0\\.1|::1) '"), 'the mesh journal pattern');
  // No Tailscale path is left: no Tailscale SSH, no system tailscale asked, no tailnet login pattern (TAS-298).
  assert.doesNotMatch(sh, /RunSSH|tailscale ip -4 >|tailscale up|from 100\\\./);
  const meshLogin = /Accepted [a-z/-]+ for [^ ]+ from (127\.0\.0\.1|::1) /;
  assert.ok(meshLogin.test('Accepted publickey for root from 127.0.0.1 port 41234 ssh2'));
  assert.ok(!meshLogin.test('Accepted publickey for root from 203.0.113.9 port 41234 ssh2'));
  // harden.sh supports --lockdown in mesh mode and checks TCP 22 serve + sshd + authorized_keys first.
  const harden = fs.readFileSync(new URL('./server/harden.sh', import.meta.url), 'utf8');
  assert.match(harden, /Lockdown: SSH only over the Taskdesk network/);
  assert.match(harden, /mesh_ssh_served/);
  assert.match(harden, /ufw allow 22\/tcp/);
  // ufw rules for a system Tailscale are never added nor deleted (they stay as someone made them).
  assert.doesNotMatch(harden, /ufw (delete )?allow (in on tailscale0|41641)/);
  assert.doesNotMatch(harden, /RunSSH|Lockdown: SSH only over Tailscale|tailscale up/);
  const unit = fs.readFileSync(new URL('../deploy/taskdesk-security.service', import.meta.url), 'utf8');
  assert.match(unit, /ExecStart=@CHECKOUT@\/scripts\/server\/secure\.sh --from-request @DATA@/);
  const path = fs.readFileSync(new URL('../deploy/taskdesk-security.path', import.meta.url), 'utf8');
  assert.match(path, /PathExists=@DATA@\/security\/request/);
});

// The functions that pick the private way in, run for real in bash with /etc/taskdesk swapped for a temp folder and a
// fake `tailscale` that answers as a running system Tailscale: only the Taskdesk network counts, a system tailscaled
// (one the machine uses for anything else) changes nothing (TAS-298).
test('harden.sh and secure.sh: the Taskdesk network is the only way in, a running system Tailscale changes nothing', async () => {
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const path = await import('node:path');
  const fn = (src, name) => {
    const m = new RegExp(`^${name}\\(\\) \\{[\\s\\S]*?^\\}$|^${name}\\(\\) \\{.*\\}$`, 'm').exec(src);
    assert.ok(m, name);
    return m[0];
  };
  const harden = fs.readFileSync(new URL('./server/harden.sh', import.meta.url), 'utf8');
  const secure = fs.readFileSync(new URL('./server/secure.sh', import.meta.url), 'utf8');
  const run = ({ network, env, tsUp }) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-harden-'));
    const etc = path.join(dir, 'etc');
    fs.mkdirSync(etc);
    fs.mkdirSync(path.join(dir, 'bin'));
    if (network) fs.writeFileSync(path.join(etc, 'network'), `${network}\n`);
    fs.writeFileSync(path.join(etc, 'env'), env);
    fs.writeFileSync(path.join(dir, 'bin', 'tailscale'), tsUp ? '#!/bin/sh\necho 100.64.0.2\n' : '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    const body = [
      'have() { command -v "$1" >/dev/null 2>&1; }',
      fn(harden, 'mesh_up'), fn(harden, 'mesh_way_in'), fn(secure, 'network'),
      'if mesh_way_in; then echo harden=mesh; else echo harden=none; fi; echo secure=$(network)',
    ].join('\n').replaceAll('/etc/taskdesk', etc);
    try {
      return execFileSync('bash', ['--norc', '-c', body], { env: { PATH: `${path.join(dir, 'bin')}:/usr/bin:/bin` }, encoding: 'utf8' }).trim().split('\n');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
  const meshEnv = 'TASKDESK_MESH_CONTROL=https://mesh.example.com\n';
  assert.deepEqual(run({ network: 'mesh', env: '', tsUp: true }), ['harden=mesh', 'secure=mesh']);
  assert.deepEqual(run({ network: '', env: meshEnv, tsUp: false }), ['harden=mesh', 'secure=mesh']);
  // The Taskdesk network set up and a system Tailscale up: still the Taskdesk network.
  assert.deepEqual(run({ network: '', env: meshEnv, tsUp: true }), ['harden=mesh', 'secure=mesh']);
  // An old server set up with Tailscale and no Taskdesk network: no private way in, SSH stays public.
  assert.deepEqual(run({ network: 'tailscale', env: '', tsUp: true }), ['harden=none', 'secure=none']);
  assert.deepEqual(run({ network: '', env: '', tsUp: false }), ['harden=none', 'secure=none']);
});
