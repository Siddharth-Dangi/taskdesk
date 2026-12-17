// The phone apps' German (ios/Taskdesk/I18n.swift, android/…/I18n.kt): complete, placeholders kept, and the same
// German as the web for the same English (web/i18n/de.ts), so one word reads the same on every device.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DE } from './i18n/de.ts';
import { ES } from './i18n/es.ts';
// @ts-ignore: plain .mjs script
import { scanApp, scanSource, keysUsed, dictFiles, dictOf, engineKeys } from '../scripts/i18n-phone-scan.mjs';

const APPS = ['ios', 'android'] as const;
const LANGS: readonly { code: 'de' | 'es'; name: string; web: Record<string, string> }[] = [
  { code: 'de', name: 'German', web: DE },
  { code: 'es', name: 'Spanish', web: ES },
];
const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

for (const app of APPS) {
  for (const { code, name, web } of LANGS) {
    test(`${app}: ${name} keeps every placeholder of its English key`, () => {
      const bad = Object.entries(dictOf(app, code) as Record<string, string>).filter(([en, tr]) => marks(en) !== marks(tr)).map(([en]) => en);
      assert.deepEqual(bad, []);
    });

    test(`${app}: the same key has the same ${name} in every area file`, () => {
      const seen = new Map<string, [string, string]>();
      const clash: string[] = [];
      for (const [file, dict] of Object.entries(dictFiles(app, code) as Record<string, Record<string, string>>)) {
        for (const [en, tr] of Object.entries(dict)) {
          const was = seen.get(en);
          if (was && was[1] !== tr) clash.push(`${en}: ${was[0]} "${was[1]}" vs ${file} "${tr}"`);
          else seen.set(en, [file, tr]);
        }
      }
      assert.deepEqual(clash, []);
    });

    test(`${app}: the same English as the web has the web's ${name}`, () => {
      const diff = Object.entries(dictOf(app, code) as Record<string, string>).filter(([en, tr]) => en in web && web[en] !== tr).map(([en, tr]) => `${en}: web "${web[en]}" vs ${app} "${tr}"`);
      assert.deepEqual(diff, []);
    });

    test(`${app}: every busy and error key of Create my server's engine has ${name} (createflow.cjs, cloudcreate.cjs)`, () => {
      const dict = dictOf(app, code) as Record<string, string>;
      const keys = engineKeys() as string[];
      assert.ok(keys.length > 30, `found the engine's keys (${keys.length})`);
      assert.ok(keys.includes('Reading your {provider} account…') && keys.includes('{provider} answered with an error ({status}).'));
      assert.deepEqual(keys.filter((k) => !(k in dict)), []);
    });

    test(`${app}: every key passed to tr() has ${name}`, () => {
      const dict = dictOf(app, code) as Record<string, string>;
      const missing = (keysUsed(app) as { file: string; key: string; interpolated?: boolean }[]).filter((k) => k.interpolated || !(k.key in dict)).map((k) => `${k.file}: ${k.key}`);
      assert.deepEqual(missing, []);
    });
  }

  test(`${app}: every UI text goes through tr() (node scripts/i18n-phone-scan.mjs ${app} lists the rest)`, () => {
    const hits = scanApp(app) as { file: string; line: number; text: string }[];
    assert.deepEqual(hits.map((h) => `${h.file}:${h.line} ${h.text}`), []);
  });
}

// A fallback after ?? / ?: and a done: argument reach the screen too (#1399).
test('the scan finds text in a fallback and in a done: argument', () => {
  const hits = (app: string, src: string) => (scanSource(app, 'x', src) as { text: string }[]).map((h) => h.text);
  assert.deepEqual(hits('ios', 'Label(t.warning ?? "Not on the channel.", systemImage: "x")'), ['Not on the channel.']);
  assert.deepEqual(hits('ios', 'await ask(["now": true], done: "Update started.")'), ['Update started.']);
  assert.deepEqual(hits('android', 'val label = hostName ?: "A computer"'), ['A computer']);
  assert.deepEqual(hits('android', 'ask(body, done = "Saved")'), ['Saved']);
  // Through tr(), empty, or a code: nothing.
  assert.deepEqual(hits('ios', 'let s = name ?? tr("A computer")'), []);
  assert.deepEqual(hits('ios', 'let s = name ?? ""'), []);
  assert.deepEqual(hits('android', 'val id = x ?: "default"'), []);
});
