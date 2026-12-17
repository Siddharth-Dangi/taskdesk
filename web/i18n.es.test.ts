import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, langOf, translate } from './i18n.ts';
import { ES } from './i18n/es.ts';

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
