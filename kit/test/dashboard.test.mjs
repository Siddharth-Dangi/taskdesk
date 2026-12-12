// Coordinator status dashboard (lib/dashboard.mjs): CI rollup handling (including null rollups from gh),
// repo fetch formatting, handoff file guard, and loopback host / request handling. Run: node --test test/*.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ckdash-')))
process.env.HOME = root
process.env.TASKDESK_KIT_HOME = path.join(root, '.config', 'taskdesk')
const coordDir = path.join(process.env.TASKDESK_KIT_HOME, 'coordinator')
const statusPath = path.join(coordDir, 'STATUS.json')

const { allowedHost, ci, fetchRepo, handleRequest, handoffPath, repoData } = await import('../lib/dashboard.mjs')

test.after(() => fs.rmSync(root, { recursive: true, force: true }))

test('ci handles null, empty, green, running, and failed rollups', () => {
  assert.equal(ci(null), 'none')
  assert.equal(ci(undefined), 'none')
  assert.equal(ci([]), 'none')
  assert.equal(ci([null]), 'none')
  assert.equal(ci([{ status: 123 }]), 'running')
  assert.equal(ci([{ conclusion: 123 }]), 'failed')
  assert.equal(ci([{ status: 'COMPLETED', conclusion: 'SUCCESS' }, { state: 'NEUTRAL' }, { conclusion: 'SKIPPED' }]), 'green')
  assert.equal(ci([{ status: 'IN_PROGRESS', conclusion: null }, { status: 'COMPLETED', conclusion: 'SUCCESS' }]), 'running')
  assert.equal(ci([{ state: 'PENDING' }, { state: 'EXPECTED' }]), 'running')
  assert.equal(ci([{ status: 'COMPLETED', conclusion: 'FAILURE' }, { status: 'IN_PROGRESS', conclusion: null }]), 'failed')
  assert.equal(ci([{ state: 'ERROR' }]), 'failed')
})

test('fetchRepo handles null statusCheckRollup, malformed entries, and filters merged PRs to 24h', async () => {
  const now = Date.UTC(2026, 11, 12, 12, 0, 0)
  const fakeGh = async args => {
    if (args.includes('open')) {
      return {
        data: [
          null,
          { number: 10, title: 'No checks', url: 'https://example.com/10', isDraft: false, statusCheckRollup: null },
          { number: 11, title: 'Passing', url: 'https://example.com/11', isDraft: true, statusCheckRollup: [{ status: 'COMPLETED', conclusion: 'SUCCESS' }] },
        ],
      }
    }
    return {
      data: [
        null,
        { number: 8, title: 'Recent', url: 'https://example.com/8', mergedAt: new Date(now - 3600_000).toISOString() },
        { number: 7, title: 'Old', url: 'https://example.com/7', mergedAt: new Date(now - 2 * 86400_000).toISOString() },
      ],
    }
  }
  const res = await fetchRepo('org/repo', fakeGh, now)
  assert.deepEqual(res, {
    open: [
      { number: 10, title: 'No checks', url: 'https://example.com/10', draft: false, ci: 'none' },
      { number: 11, title: 'Passing', url: 'https://example.com/11', draft: true, ci: 'green' },
    ],
    merged: [{ number: 8, title: 'Recent', url: 'https://example.com/8', mergedAt: new Date(now - 3600_000).toISOString() }],
  })
  assert.deepEqual(
    await fetchRepo('org/repo', async args => (args.includes('open') ? { data: [] } : { error: 'rate limited' }), now),
    { open: [], merged: [] },
  )
  assert.deepEqual(await fetchRepo('org/repo', async () => ({ error: 'gh failed' }), now), { error: 'gh failed' })
  assert.deepEqual(await fetchRepo('org/repo', async () => null, now), { error: 'unreadable answer from gh' })
})

test('repoData caches results, deduplicates in-flight fetches, and recovers from rejections', async () => {
  const cache = {}
  let t = 100_000
  let calls = 0
  let fail = true
  const load = async () => {
    calls++
    if (fail) throw new Error('boom')
    return { open: [{ number: calls }], merged: [] }
  }

  assert.deepEqual(repoData('org/repo', { load, now: () => t, cache }), { loading: true })
  assert.deepEqual(repoData('org/repo', { load, now: () => t, cache }), { loading: true })

  await new Promise(r => setImmediate(r))
  assert.equal(calls, 1)
  assert.deepEqual(repoData('org/repo', { load, now: () => t, cache }), { error: 'boom' })
  assert.equal(calls, 1)

  fail = false
  t += 61_000
  assert.deepEqual(repoData('org/repo', { load, now: () => t, cache }), { error: 'boom' })
  await new Promise(r => setImmediate(r))
  assert.equal(calls, 2)
  assert.deepEqual(repoData('org/repo', { load, now: () => t, cache }), { open: [{ number: 2 }], merged: [] })
})

test('handoffPath accepts only existing absolute HANDOFF*.md files', () => {
  const handoff = path.join(root, 'HANDOFF-today.md')
  const other = path.join(root, 'notes.md')
  fs.writeFileSync(handoff, '# Handoff\n')
  fs.writeFileSync(other, 'nope\n')

  assert.equal(handoffPath({ handoff }), handoff)
  assert.equal(handoffPath({ handoff: other }), null)
  assert.equal(handoffPath({ handoff: 'HANDOFF-today.md' }), null)
  assert.equal(handoffPath({ handoff: path.join(root, 'HANDOFF-missing.md') }), null)
  assert.equal(handoffPath(null), null)
})

test('allowedHost and handleRequest enforce loopback host, method, routes, and malformed STATUS.json', async () => {
  for (const h of ['localhost', 'localhost:4040', '127.0.0.1:4040', '[::1]:4040', 'status.localhost:4040', 'a.b.localhost']) {
    assert.equal(allowedHost(h), true, h)
  }
  for (const h of ['', '.localhost', 'evil.com', 'localhost.evil.com', 'foo..localhost']) {
    assert.equal(allowedHost(h), false, h)
  }

  const server = http.createServer(handleRequest)
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const port = server.address().port
  try {
    const req = (pathStr, { method = 'GET', host = `127.0.0.1:${port}` } = {}) =>
      new Promise((resolve, reject) => {
        const r = http.request({ host: '127.0.0.1', port, path: pathStr, method, headers: { Host: host } }, res => {
          let body = ''
          res.on('data', d => (body += d))
          res.on('end', () => resolve({ status: res.statusCode, body }))
        })
        r.on('error', reject)
        r.end()
      })

    assert.equal((await req('/healthz')).status, 200)
    assert.equal((await req('/healthz', { host: 'evil.com' })).status, 403)
    assert.equal((await req('/healthz', { host: '.localhost' })).status, 403)
    assert.equal((await req('/healthz', { method: 'POST' })).status, 405)
    assert.equal((await req('/handoff')).status, 404)
    assert.equal((await req('/api/status')).status, 200)
    assert.equal((await req('http://[::1')).status, 400)

    fs.mkdirSync(coordDir, { recursive: true })
    fs.writeFileSync(statusPath, 'null')
    let st = await req('/api/status')
    assert.equal(st.status, 200)
    assert.match(JSON.parse(st.body).error, /expected an object/)

    fs.writeFileSync(statusPath, JSON.stringify({ handoff: { bad: true }, repos: [] }))
    st = await req('/api/status')
    assert.equal(st.status, 200)
    assert.equal(JSON.parse(st.body).handoff, null)

    const handoff = path.join(coordDir, 'HANDOFF.md')
    fs.writeFileSync(handoff, '# Status handoff\n')
    fs.writeFileSync(statusPath, JSON.stringify({ handoff, repos: [] }))
    st = await req('/api/status')
    assert.equal(st.status, 200)
    assert.deepEqual(JSON.parse(st.body).handoff, { name: 'HANDOFF.md', exists: true })
    const hRes = await req('/handoff')
    assert.equal(hRes.status, 200)
    assert.equal(hRes.body, '# Status handoff\n')
  } finally {
    server.closeAllConnections()
    await new Promise(r => server.close(r))
  }
})
