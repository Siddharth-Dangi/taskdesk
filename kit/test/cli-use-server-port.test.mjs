// `taskdesk use-server … --port n`: the port of the gateway over Tailscale no longer does anything (the desktop app's
// proxy finds the person's gateway, TAS-298). Older scripts may still pass it: accepted and ignored until 2027-03-31,
// then remove this test and the comment at `case 'use-server'` in bin/taskdesk.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'taskdesk')

function run(args) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'td-useserver-'))
  try {
    const env = { ...process.env, HOME: home, TASKDESK_KIT_HOME: path.join(home, '.config', 'taskdesk'), TASKDESK_KIT_SECRETS: 'file' }
    return spawnSync(process.execPath, [BIN, ...args], { env, encoding: 'utf8', input: '' })
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
}

test('use-server takes --port n and ignores it: the same answer as without it', () => {
  const without = run(['use-server', 'td-alice.example.com'])
  const withPort = run(['use-server', '--port', '7400', 'td-alice.example.com'])
  // No gateway key in a fresh HOME: both stop at the same point, so --port neither failed nor became the target.
  assert.notEqual(without.status, 0)
  assert.equal(withPort.status, without.status)
  assert.equal(withPort.stderr, without.stderr)
  assert.doesNotMatch(withPort.stderr, /7400|--port/)
})

test('the help no longer lists --port for use-server', () => {
  const src = fs.readFileSync(BIN, 'utf8')
  assert.match(src, /^ {2}use-server <ssh host\|url> \[--person p\]$/m)
  assert.ok(src.includes('accepted and ignored until 2027-03-31'))
})
