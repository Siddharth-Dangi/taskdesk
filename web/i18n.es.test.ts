import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, langOf, translate } from './i18n.ts';
import { DE, DE_CORE } from './i18n/de.ts';
import { ES, ES_CORE } from './i18n/es.ts';
import { PARTS } from './i18n/es/index.ts';
// @ts-ignore: plain .mjs script
import { keysUsed } from '../scripts/i18n-scan.mjs';

test('Spanish is a registered language', () => {
  assert.ok(LANGUAGES.some((l) => l.code === 'es' && l.native === 'Español'));
  assert.equal(langOf('es'), 'es');
  assert.equal(langOf('fr'), 'en');
});

test('Spanish translates, fills placeholders and falls back to English', () => {
  assert.equal(translate('es', 'Settings'), 'Ajustes');
  assert.equal(translate('es', 'Archive'), 'Archivo');
  assert.equal(translate('es', 'Archive##verb'), 'Archivar');
  assert.equal(translate('es', 'Next run {when}', { when: 'mañana' }), 'Próxima ejecución mañana');
  assert.equal(translate('es', 'A string nobody has translated yet'), 'A string nobody has translated yet');
});

test('every Spanish string keeps the placeholders of its English key', () => {
  const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
  for (const [key, value] of Object.entries(ES)) assert.equal(placeholders(value), placeholders(key), key);
});

test('the same key has the same Spanish in every area', () => {
  const seen = new Map<string, [string, string]>();
  const clash: string[] = [];
  for (const [area, dict] of [['core', ES_CORE] as const, ...Object.entries(PARTS)]) {
    for (const [en, es] of Object.entries(dict)) {
      const was = seen.get(en);
      if (was && was[1] !== es) clash.push(`${en}: ${was[0]} "${was[1]}" vs ${area} "${es}"`);
      else seen.set(en, [area, es]);
    }
  }
  assert.deepEqual(clash, []);
});

test('Spanish covers every core key and every key passed to t()', () => {
  assert.deepEqual(Object.keys(DE_CORE).filter((k) => !(k in ES_CORE)), []);
  assert.deepEqual(Object.keys(DE).filter((k) => !(k in ES)), []);
  const missing = (keysUsed() as { file: string; key: string }[]).filter((k) => !(k.key in ES)).map((k) => `${k.file}: ${k.key}`);
  assert.deepEqual(missing, []);
});
