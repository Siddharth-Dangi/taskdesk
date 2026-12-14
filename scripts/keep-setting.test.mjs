// keep_setting (scripts/server/lib.sh): mesh.sh keeps TASKDESK_MESH_HOST (and mesh-first.sh TASKDESK_OWNER_ID) from the
// bootstrap, so a later run over SSH without them uses the same ones.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'server', 'lib.sh')

function keep(file, env = {}) {
  const r = spawnSync('bash', ['--norc', '-c', `set -euo pipefail; . "${LIB}"; keep_setting "$F" TASKDESK_MESH_HOST mesh.example.com`], {
    env: { PATH: process.env.PATH, F: file, ...env },
    encoding: 'utf8',
  })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim()
}

test('default without a value or a file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-keep-'))
  assert.equal(keep(path.join(dir, 'mesh.conf')), 'mesh.example.com')
  assert.equal(fs.existsSync(path.join(dir, 'mesh.conf')), false)
})

test('a value from the bootstrap is used by a later run without it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-keep-'))
  const f = path.join(dir, 'etc', 'mesh.conf')
  assert.equal(keep(f, { TASKDESK_MESH_HOST: 'td.example.com' }), 'td.example.com')
  assert.equal(keep(f), 'td.example.com')
  assert.equal(keep(f, { TASKDESK_MESH_HOST: 'other.example.com' }), 'other.example.com')
  assert.equal(keep(f), 'other.example.com')
  assert.equal(fs.readFileSync(f, 'utf8'), 'TASKDESK_MESH_HOST=other.example.com\n')
})

test('other settings in the file stay, and the file is never run as code', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-keep-'))
  const f = path.join(dir, 'mesh.conf')
  const mark = path.join(dir, 'ran')
  fs.writeFileSync(f, `TASKDESK_OWNER_ID=alice\nX=$(touch ${mark})\n`)
  keep(f, { TASKDESK_MESH_HOST: 'box.example.com' })
  assert.match(fs.readFileSync(f, 'utf8'), /TASKDESK_OWNER_ID=alice/)
  assert.equal(keep(f), 'box.example.com')
  assert.equal(fs.existsSync(mark), false)
})

test('a dry run reads but writes nothing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-keep-'))
  const f = path.join(dir, 'mesh.conf')
  assert.equal(keep(f, { TASKDESK_MESH_HOST: 'box.example.com', DRY_RUN: '1' }), 'box.example.com')
  assert.equal(fs.existsSync(f), false)
})
