// Strict mode (lib/strict.mjs): denying claude.ai connectors in ~/.claude/settings.json while keeping
// Anthropic's own connectors and user-defined denials intact. Run: node --test test/*.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ckstrict-')))
const bin = path.join(root, 'bin')
const cfg = path.join(root, '.config', 'taskdesk')
fs.mkdirSync(bin, { recursive: true })
const claudeBin = path.join(bin, 'claude')
const fakeOut = path.join(root, 'claude-mcp-out.txt')
fs.writeFileSync(
  claudeBin,
  `#!/bin/sh
if [ "$1" = "mcp" ] && [ "$2" = "list" ]; then
  if [ -f ${JSON.stringify(fakeOut)} ]; then
    cat ${JSON.stringify(fakeOut)}
    exit 0
  fi
  exit 1
fi
exit 1
`,
  { mode: 0o755 },
)

process.env.HOME = root
process.env.TASKDESK_KIT_HOME = cfg
process.env.PATH = `${bin}:${process.env.PATH ?? ''}`

const { applyStrict, claudeAiConnectors, strictSeenAt, strictState } = await import('../lib/strict.mjs')
const SETTINGS = path.join(root, '.claude', 'settings.json')
const SEEN = path.join(cfg, 'strict-denied.json')
const readSettings = () => JSON.parse(fs.readFileSync(SETTINGS, 'utf8'))

test.after(() => fs.rmSync(root, { recursive: true, force: true }))

test('initial state and empty claude mcp list', () => {
  assert.equal(strictState(), false)
  assert.equal(strictSeenAt(), null)
  assert.deepEqual(claudeAiConnectors(), [])
  assert.throws(() => applyStrict('keep-anthropic'), /Could not list the claude\.ai connectors/)
  assert.equal(applyStrict(false), 'claude.ai connectors on')
  assert.deepEqual(readSettings(), {})
  fs.rmSync(SETTINGS, { force: true })
})

test('keep-anthropic with only Anthropic or only non-Anthropic servers', () => {
  fs.writeFileSync(fakeOut, 'claude.ai Claude Docs: https://api.anthropic.com/mcp/docs\n')
  assert.equal(applyStrict('keep-anthropic'), '0 claude.ai connectors off, kept: claude.ai Claude Docs')
  assert.equal(strictState(), false)
  assert.equal(readSettings().deniedMcpServers, undefined)

  fs.rmSync(SEEN, { force: true })
  fs.writeFileSync(fakeOut, 'claude.ai Solo Tool: https://solo.example.com/mcp\n')
  assert.equal(applyStrict('keep-anthropic'), '1 claude.ai connectors off, kept: none')
  assert.equal(strictState(), 'keep-anthropic')

  // Switching to an account whose claude mcp list is empty still keeps seen denials.
  fs.rmSync(fakeOut, { force: true })
  assert.equal(applyStrict('keep-anthropic'), '1 claude.ai connectors off, kept: none')
  assert.deepEqual(readSettings().deniedMcpServers, [{ serverName: 'claude.ai Solo Tool' }])

  fs.rmSync(SEEN, { force: true })
  fs.rmSync(SETTINGS, { force: true })
})

test('claudeAiConnectors parses only claude.ai HTTP/HTTPS lines', () => {
  fs.writeFileSync(
    fakeOut,
    [
      'Checking MCP server health...',
      'claude.ai Claude Docs: https://api.anthropic.com/mcp/docs - Connected',
      'claude.ai Acme Wiki: https://mcp.example.com/sse (Needs auth)',
      'github: https://api.githubcopilot.com/mcp/ - Connected',
      'local-tool: npx some-pkg - Connected',
    ].join('\n'),
  )
  assert.deepEqual(claudeAiConnectors(), [
    { name: 'claude.ai Claude Docs', url: 'https://api.anthropic.com/mcp/docs' },
    { name: 'claude.ai Acme Wiki', url: 'https://mcp.example.com/sse' },
  ])
})

test('keep-anthropic denies non-Anthropic claude.ai servers and preserves user entries', () => {
  fs.mkdirSync(path.dirname(SETTINGS), { recursive: true })
  fs.writeFileSync(
    SETTINGS,
    JSON.stringify({
      theme: 'dark',
      deniedMcpServers: [{ serverName: 'user-custom' }],
    }),
  )
  fs.writeFileSync(
    fakeOut,
    [
      'claude.ai Claude Docs: https://api.anthropic.com/mcp/docs',
      'claude.ai Acme Wiki: https://mcp.example.com/sse',
      'claude.ai Chat Tool: http://chat.example.com/mcp',
    ].join('\n'),
  )

  const summary = applyStrict('keep-anthropic')
  assert.equal(summary, '2 claude.ai connectors off, kept: claude.ai Claude Docs')
  assert.equal(strictState(), 'keep-anthropic')
  assert.ok(strictSeenAt())

  const s = readSettings()
  assert.equal(s.theme, 'dark')
  assert.equal(s.env, undefined)
  assert.deepEqual(s.deniedMcpServers, [
    { serverName: 'user-custom' },
    { serverName: 'claude.ai Acme Wiki' },
    { serverName: 'claude.ai Chat Tool' },
  ])
  const seen = JSON.parse(fs.readFileSync(SEEN, 'utf8'))
  assert.deepEqual(seen.names, ['claude.ai Acme Wiki', 'claude.ai Chat Tool'])
  assert.deepEqual(seen.kept, ['claude.ai Claude Docs'])
})

test('re-running keep-anthropic drops servers that move to api.anthropic.com', () => {
  fs.writeFileSync(
    fakeOut,
    [
      'claude.ai Claude Docs: https://api.anthropic.com/mcp/docs',
      'claude.ai Acme Wiki: https://api.anthropic.com/acme',
      'claude.ai Chat Tool: https://chat.example.com/mcp',
    ].join('\n'),
  )
  const summary = applyStrict('keep-anthropic')
  assert.equal(summary, '1 claude.ai connectors off, kept: claude.ai Acme Wiki, claude.ai Claude Docs')
  assert.deepEqual(readSettings().deniedMcpServers, [
    { serverName: 'user-custom' },
    { serverName: 'claude.ai Chat Tool' },
  ])
})

test('all mode and off mode toggle env and strip only kit-managed denials', () => {
  assert.equal(applyStrict('all'), 'all claude.ai connectors off')
  assert.equal(strictState(), 'all')
  let s = readSettings()
  assert.equal(s.env.ENABLE_CLAUDEAI_MCP_SERVERS, 'false')
  assert.deepEqual(s.deniedMcpServers, [{ serverName: 'user-custom' }])

  // refresh: false reuses seen.names without invoking claude
  fs.rmSync(fakeOut, { force: true })
  assert.equal(applyStrict('keep-anthropic', { refresh: false }), '1 claude.ai connectors off, kept: claude.ai Acme Wiki, claude.ai Claude Docs')
  assert.equal(strictState(), 'keep-anthropic')
  assert.equal(readSettings().env, undefined)
  assert.deepEqual(readSettings().deniedMcpServers, [
    { serverName: 'user-custom' },
    { serverName: 'claude.ai Chat Tool' },
  ])

  // turning strict off removes kit denials and deletes deniedMcpServers when no user entry remains
  fs.writeFileSync(
    SETTINGS,
    JSON.stringify({ deniedMcpServers: [{ serverName: 'claude.ai Chat Tool' }] }),
  )
  assert.equal(applyStrict(false), 'claude.ai connectors on')
  assert.equal(strictState(), false)
  s = readSettings()
  assert.equal(s.deniedMcpServers, undefined)
  assert.equal(s.env, undefined)
})
