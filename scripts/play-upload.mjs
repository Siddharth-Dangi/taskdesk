#!/usr/bin/env node
// Uploads a signed Android App Bundle (AAB) and its R8 mapping file to Google Play (.github/workflows/android-release.yml),
// using the Play service account's short-lived OAuth token (Workload Identity Federation, no service-account key file).
//
// Why this script exists instead of r0adkll/upload-google-play:
// Play's edits.commit defaults to changesInReviewBehavior=CANCEL_IN_REVIEW_AND_SUBMIT. When Managed publishing is off,
// Play rejects changesNotSentForReview=true ("Changes are sent for review automatically"), and a plain fallback commit
// without changesInReviewBehavior=ERROR_IF_IN_REVIEW sweeps any saved unsent Play Console draft (e.g. a store-listing
// edit) into review, silently canceling and restarting an active Play review.
//
// Here every commit passes changesInReviewBehavior=ERROR_IF_IN_REVIEW:
// - Internal uploads try changesNotSentForReview=true first (required while Play holds changes back after a rejection),
//   and only retry without changesNotSentForReview when Play says changes are sent automatically.
// - If Play refuses with "You already have changes in review" (because unsent Play Console drafts would replace the
//   active review), internal uploads delete the uncommitted edit, emit a GitHub Actions warning, write uploaded=false,
//   and exit 0 so the active review stays untouched while the signed AAB remains available as the run's artifact.
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const API_ROOT = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications'
const UPLOAD_ROOT = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications'

export function isAutoReviewError(err) {
  return err?.status === 400 && /Changes are sent for review automatically|changesNotSentForReview must not be set/i.test(err.message)
}

export function isChangesInReviewError(err) {
  return (err?.status === 400 || err?.status === 409) && /You already have changes in review|FAILED_PRECONDITION.*review|ERROR_IF_IN_REVIEW/i.test(err.message)
}

export function readReleaseNotes(dir) {
  if (!dir || !existsSync(dir)) return []
  const notes = []
  for (const entry of readdirSync(dir).sort()) {
    const match = /^whatsnew-([a-zA-Z]{2,3}(?:-[a-zA-Z0-9]+)*)$/.exec(entry)
    if (!match) continue
    const text = readFileSync(path.join(dir, entry), 'utf8').trim()
    if (text) notes.push({ language: match[1], text })
  }
  return notes
}

export async function uploadToPlay(opts, deps = {}) {
  const {
    token,
    pkg = 'dev.taskdesk.mobile',
    track = 'internal',
    status = 'completed',
    releaseName,
    bundlePath,
    mappingPath,
    whatsNewDir,
  } = opts
  const fetchImpl = deps.fetch ?? globalThis.fetch
  const log = deps.log ?? console.log
  const warn = deps.warn ?? ((msg) => console.log(`::warning::${msg}`))

  if (!token || (!bundlePath && !opts.bundleBytes && !deps.bundleBytes) || !releaseName) {
    throw new Error('PLAY_TOKEN, BUNDLE_FILE and RELEASE_NAME are required.')
  }
  const bundleBytes = opts.bundleBytes ?? deps.bundleBytes ?? readFileSync(bundlePath)
  const mappingBytes = opts.mappingBytes !== undefined
    ? opts.mappingBytes
    : deps.mappingBytes !== undefined
      ? deps.mappingBytes
      : (mappingPath && existsSync(mappingPath) && statSync(mappingPath).size > 0 ? readFileSync(mappingPath) : null)
  const releaseNotes = opts.releaseNotes ?? deps.releaseNotes ?? readReleaseNotes(whatsNewDir)

  const base = `${API_ROOT}/${pkg}`
  const uploadBase = `${UPLOAD_ROOT}/${pkg}`

  async function call(url, { method = 'GET', headers = {}, body, timeoutMs = 60_000 } = {}) {
    const res = await fetchImpl(url, {
      method,
      headers: { authorization: `Bearer ${token}`, ...headers },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    if (!res.ok) {
      const err = new Error(`${method} ${url}: ${res.status} ${text.slice(0, 500)}`)
      err.status = res.status
      err.body = text
      throw err
    }
    return text ? JSON.parse(text) : null
  }

  let editId
  try {
    editId = (await call(`${base}/edits`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    })).id

    const bundle = await call(`${uploadBase}/edits/${editId}/bundles?uploadType=media`, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: bundleBytes,
      timeoutMs: 180_000,
    })
    const versionCode = String(bundle.versionCode)

    if (mappingBytes) {
      await call(`${uploadBase}/edits/${editId}/apks/${versionCode}/deobfuscationFiles/proguard?uploadType=media`, {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream' },
        body: mappingBytes,
        timeoutMs: 120_000,
      })
    }

    const release = {
      name: releaseName,
      versionCodes: [versionCode],
      status,
      ...(releaseNotes.length ? { releaseNotes } : {}),
    }
    await call(`${base}/edits/${editId}/tracks/${encodeURIComponent(track)}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ track, releases: [release] }),
    })

    const commitUrl = (notSent) => {
      const params = new URLSearchParams({ changesInReviewBehavior: 'ERROR_IF_IN_REVIEW' })
      if (notSent) params.set('changesNotSentForReview', 'true')
      return `${base}/edits/${editId}:commit?${params}`
    }

    try {
      await call(commitUrl(track === 'internal'), { method: 'POST' })
    } catch (err) {
      if (track === 'internal' && isAutoReviewError(err)) {
        await call(commitUrl(false), { method: 'POST' })
      } else {
        throw err
      }
    }

    log(`Uploaded ${releaseName} (versionCode ${versionCode}) to Google Play track "${track}".`)
    return { uploaded: true, versionCode }
  } catch (err) {
    if (editId) {
      await call(`${base}/edits/${editId}`, { method: 'DELETE' }).catch(() => {})
    }
    if (track === 'internal' && isChangesInReviewError(err)) {
      const msg = `Skipped Google Play internal upload for ${releaseName}: committing now would cancel and restart the active Play review (unsent Play Console draft changes exist while a submission is in review). The signed AAB is saved as this run's artifact.`
      warn(msg)
      return { uploaded: false, skipped: 'in_review', message: msg }
    }
    throw err
  }
}

async function main() {
  const result = await uploadToPlay({
    token: process.env.PLAY_TOKEN,
    pkg: process.env.PLAY_PACKAGE || 'dev.taskdesk.mobile',
    track: process.env.PLAY_TRACK || 'internal',
    status: process.env.PLAY_STATUS || 'completed',
    releaseName: process.env.RELEASE_NAME,
    bundlePath: process.env.BUNDLE_FILE,
    mappingPath: process.env.MAPPING_FILE,
    whatsNewDir: process.env.WHATSNEW_DIR,
  })
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `uploaded=${result.uploaded ? 'true' : 'false'}\n`)
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const line = result.uploaded
      ? `Uploaded to Google Play (${process.env.PLAY_TRACK || 'internal'}, versionCode ${result.versionCode}).\n`
      : `${result.message}\n`
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, line)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`::error::Google Play upload failed: ${err.message}`)
    process.exit(1)
  })
}
