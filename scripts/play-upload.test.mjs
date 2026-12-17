import { test } from 'node:test'
import assert from 'node:assert/strict'
import { uploadToPlay } from './play-upload.mjs'

function mockPlay(commitResponses) {
  const calls = []
  let commitIdx = 0
  const fetch = async (url, init = {}) => {
    calls.push({ method: init.method || 'GET', url })
    if (url.endsWith('/edits') && init.method === 'POST') {
      return new Response(JSON.stringify({ id: 'edit-42' }), { status: 200 })
    }
    if (url.includes('/bundles?uploadType=media')) {
      return new Response(JSON.stringify({ versionCode: 410 }), { status: 200 })
    }
    if (url.includes('/deobfuscationFiles/proguard')) {
      return new Response(JSON.stringify({}), { status: 200 })
    }
    if (url.includes('/tracks/')) {
      return new Response(JSON.stringify({ track: 'internal' }), { status: 200 })
    }
    if (url.includes(':commit?')) {
      const next = commitResponses[commitIdx++]
      return new Response(JSON.stringify(next.body), { status: next.status })
    }
    if (url.endsWith('/edits/edit-42') && init.method === 'DELETE') {
      return new Response('', { status: 204 })
    }
    throw new Error(`Unexpected call: ${init.method} ${url}`)
  }
  return { calls, fetch }
}

const baseOpts = {
  token: 'tok',
  track: 'internal',
  releaseName: '0.5.1 (build 410)',
  bundlePath: '/unused/app.aab',
  bundleBytes: new Uint8Array([1, 2, 3]),
  mappingBytes: new Uint8Array([4, 5]),
  releaseNotes: [{ language: 'en-US', text: '- Fixes' }],
}

test('internal upload falls back when Play auto-sends changes and skips instead of canceling an active review', async () => {
  const warnings = []
  const { calls, fetch } = mockPlay([
    {
      status: 400,
      body: { error: { code: 400, message: 'Changes are sent for review automatically. The query parameter changesNotSentForReview must not be set.' } },
    },
    {
      status: 400,
      body: { error: { code: 400, status: 'FAILED_PRECONDITION', message: 'You already have changes in review. Cancel this review or wait for it to complete before you try again.' } },
    },
  ])
  const res = await uploadToPlay(baseOpts, { fetch, warn: (m) => warnings.push(m), log: () => {} })
  assert.equal(res.uploaded, false)
  assert.equal(res.skipped, 'in_review')
  assert.equal(warnings.length, 1)
  const commits = calls.filter((c) => c.url.includes(':commit?')).map((c) => c.url)
  assert.equal(commits.length, 2)
  assert.match(commits[0], /changesInReviewBehavior=ERROR_IF_IN_REVIEW/)
  assert.match(commits[0], /changesNotSentForReview=true/)
  assert.match(commits[1], /changesInReviewBehavior=ERROR_IF_IN_REVIEW/)
  assert.doesNotMatch(commits[1], /changesNotSentForReview/)
  assert.ok(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/edits/edit-42')))
})

test('internal upload succeeds on auto-review fallback when no unsent draft conflicts with review', async () => {
  const { calls, fetch } = mockPlay([
    {
      status: 400,
      body: { error: { code: 400, message: 'Changes are sent for review automatically. The query parameter changesNotSentForReview must not be set.' } },
    },
    { status: 200, body: { id: 'edit-42' } },
  ])
  const res = await uploadToPlay(baseOpts, { fetch, log: () => {} })
  assert.deepEqual(res, { uploaded: true, versionCode: '410' })
  assert.ok(!calls.some((c) => c.method === 'DELETE'))
})
