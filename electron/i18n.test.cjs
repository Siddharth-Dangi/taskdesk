// The desktop app's own words in German (i18n.cjs): placeholders kept, every key the app uses has German, the tables
// (start page, network check, dialogs) come out translated, and English stays the source text.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const i18n = require('./i18n.cjs');
const connect = require('./connect.cjs');
const netcheck = require('./netcheck.cjs');
const serverVersion = require('./serverversion.cjs');
const computerAgent = require('./computeragent.cjs');
const install = require('./install.cjs');

const marks = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Every literal key the app's files pass to L(), h() (the pages), item() (menu) or role(r, …), with its file. */
function keysUsed() {
  const out = [];
  const lit = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|\x60([^\x60$]*)\x60)`;
  const re = new RegExp(String.raw`\b(?:L|h|item)\(\s*${lit}|\brole\('\w+',\s*${lit}`, 'g');
  for (const f of fs.readdirSync(__dirname).filter((f) => f.endsWith('.cjs') && !f.endsWith('.test.cjs'))) {
    const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
    for (const m of src.matchAll(re)) {
      const key = m.slice(1).find((x) => x !== undefined);
      out.push({ file: f, key: key.replace(/\\(.)/g, '$1') });
    }
  }
  return out;
}

test('German keeps every placeholder of its English key', () => {
  for (const [en, de] of Object.entries(i18n.DE)) assert.deepEqual(marks(de), marks(en), en);
});

test('tr: German, English fallback, placeholders filled', () => {
  assert.equal(i18n.tr('de', 'Add Server…'), 'Server hinzufügen …');
  assert.equal(i18n.tr('en', 'Add Server…'), 'Add Server…');
  assert.equal(i18n.tr('xx', 'Add Server…'), 'Add Server…');
  assert.equal(i18n.tr('de', 'Not a known key {x}', { x: 1 }), 'Not a known key 1');
  assert.equal(i18n.tr('de', 'Connect to {host}', { host: 'example.com' }), 'Mit example.com verbinden');
  assert.equal(i18n.tr('en', 'Connect to {host}', {}), 'Connect to {host}');
  assert.equal(i18n.langOf('de'), 'de');
  assert.equal(i18n.langOf('xx'), 'en');
  assert.equal(i18n.esc('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
});

test('setLang: says when it changed; t follows it', () => {
  assert.equal(i18n.getLang(), 'en');
  assert.equal(i18n.setLang('de'), true);
  assert.equal(i18n.setLang('de'), false);
  assert.equal(i18n.t('Quit'), 'Beenden');
  assert.equal(i18n.setLang('nope'), true);
  assert.equal(i18n.getLang(), 'en');
  assert.equal(i18n.t('Quit'), 'Quit');
});

test('every key the app uses has German', () => {
  const used = keysUsed();
  assert.ok(used.length > 150, `found only ${used.length} keys: the scan is broken`);
  const missing = used.filter((u) => !(u.key in i18n.DE)).map((u) => `${u.file}: ${u.key}`);
  assert.deepEqual([...new Set(missing)], []);
});

// Texts the app keeps in tables and translates where it shows them: in German every one differs from its English.
function both(fn) {
  i18n.setLang('en');
  const en = fn();
  i18n.setLang('de');
  try {
    return { en, de: fn() };
  } finally {
    i18n.setLang('en');
  }
}
function translated(en, de, what) {
  for (const k of Object.keys(en)) {
    if (typeof en[k] !== 'string' || !/[a-z]{3}/.test(en[k])) continue;
    assert.notEqual(de[k], en[k], `${what}.${k} has no German: ${en[k]}`);
  }
}

test('the start page, the network check and the dialogs come out in German', () => {
  for (const kind of ['connecting', 'starting', 'noservice', 'meshdown', 'joining', 'offline', 'unreachable', 'error']) {
    const { en, de } = both(() => connect.pageState({ url: 'https://example.com', reason: { kind }, mac: false }));
    translated({ title: en.title, body: en.body }, { title: de.title, body: de.body }, kind);
  }
  for (const verdict of ['ok', 'offline', 'nointernet', 'dns', 'portal']) {
    const { en, de } = both(() => netcheck.textOf(verdict));
    translated(en, de, verdict);
  }
  for (const reason of ['tailscale', 'name', 'timeout', 'refused', 'tls', 'http', 'mesh', 'unknown']) {
    const { en, de } = both(() => netcheck.textOf('server', { reason, status: 502 }));
    translated(en, de, reason);
  }
  for (const url of ['http://127.0.0.1:5270', 'https://example.com']) {
    const { en, de } = both(() => serverVersion.oldServiceNotice(url, 404, null));
    translated({ message: en.message, detail: en.detail }, { message: de.message, detail: de.detail }, url);
  }
  for (const phase of ['ask', 'installing', 'failed']) {
    const { en, de } = both(() => install.installState({ phase }));
    translated({ title: en.title, body: en.body }, { title: de.title, body: de.body }, `install.${phase}`);
  }
  for (const [command, kind] of [['claude -p', 'spawn'], ['cua-driver mcp', 'spawn'], ['x', 'spawn'], ['f', 'action'], ['ls', 'run']]) {
    const { en, de } = both(() => computerAgent.confirmText({ task: { id: 't1' }, command, kind }));
    translated(en, de, command);
  }
  for (const purpose of Object.keys(computerAgent.PURPOSES)) {
    const { en, de } = both(() => computerAgent.confirmText({ task: { id: 't1' }, command: 'a\nb', kind: 'run', purpose }));
    translated({ message: en.message, detail: en.detail }, { message: de.message, detail: de.detail }, purpose);
  }
});

test('the pages: English as before, German in German', () => {
  const state = connect.pageState({ url: 'https://example.com', reason: { kind: 'unreachable' }, mac: false });
  const html = (url) => decodeURIComponent(url.slice(url.indexOf(',') + 1));
  const pages = both(() => ({ start: html(connect.offlinePage(state)) }));
  assert.match(pages.en.start, /Retry now/);
  assert.match(pages.en.start, /'Trying again in \{n\} s'|"Trying again in \{n\} s"/);
  assert.match(pages.de.start, /Jetzt erneut versuchen/);
  assert.match(pages.de.start, /<html lang="de">/);
});

// keysUsed sees only literals passed to L()/h(): a template string in main.cjs never reaches it. The menu items and
// dialogs about a server this app created and the setup watch's notification were English in German that way (#1400).
test('main.cjs: menu items, dialogs and notifications go through L(), no English template of their own', () => {
  const src = fs.readFileSync(path.join(__dirname, 'main.cjs'), 'utf8');
  const raw = [...src.matchAll(/\b(?:label|message|detail|title|body):\s*(['"`])([A-Z][a-z]+ [a-z][^'"`]*)\1?/g)].map((m) => m[2]);
  assert.deepEqual(raw, []);
  const buttons = [...src.matchAll(/\bbuttons:\s*\[\s*['"`]/g)].map((m) => src.slice(m.index, m.index + 60));
  assert.deepEqual(buttons, []);
});

test('a server this app created: its menu items and dialogs in German', () => {
  const de = (key, vars) => i18n.tr('de', key, vars);
  assert.equal(de('Delete This Server at {provider}…', { provider: 'Hetzner' }), 'Diesen Server bei Hetzner löschen …');
  assert.equal(de('Server at {provider} Not Joined ({server})…', { provider: 'Hetzner', server: 'taskdesk' }), 'Server bei Hetzner nicht verbunden (taskdesk) …');
  assert.match(de('Created {time}, id {id}. {provider} bills it until you delete it. Connect to it from File › Set Up a New Server…, or delete it in {provider}’s console.', { time: '1.1.2027', id: '42', provider: 'Hetzner' }), /Datei › Neuen Server einrichten …/);
  assert.equal(de('Your Taskdesk server is ready'), 'Dein Taskdesk-Server ist bereit');
});

test('French keeps every placeholder and covers every key the app uses', () => {
  const marks = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
  for (const [en, fr] of Object.entries(i18n.FR)) assert.equal(marks(fr), marks(en), en);
  const used = keysUsed();
  const missing = used.filter((u) => !(u.key in i18n.FR)).map((u) => `${u.file}: ${u.key}`);
  assert.deepEqual([...new Set(missing)], []);
  assert.equal(i18n.langOf('fr'), 'fr');
  assert.equal(i18n.tr('fr', 'Settings…'), 'Paramètres…');
});
