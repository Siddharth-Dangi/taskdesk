import test from 'node:test';
import assert from 'node:assert/strict';
import * as settings from './settings.ts';

test('Spanish is a valid UI language', () => {
  assert.equal(settings.languageOf('es'), 'es');
  assert.equal(settings.languageOf('de'), 'de');
  assert.equal(settings.languageOf('xx'), 'en');
  assert.equal(settings.LANGUAGE_NAMES.es, 'Spanish');
});
