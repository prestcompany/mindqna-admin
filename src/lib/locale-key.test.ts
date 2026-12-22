import assert from 'node:assert/strict';
import test from 'node:test';

import type { LocaleWord } from '@/client/types';
import {
  emptyTranslations,
  keyFormatProblem,
  latestByLocale,
  planTranslationWrites,
  rowsForKey,
  rowsWithKey,
  translationsFrom,
} from './locale-key';

const row = (id: number, key: string, locale: LocaleWord['locale'], value: string, createdAt = '2026-01-01T00:00:00Z') =>
  ({ id, key, locale, value, createdAt }) as LocaleWord;

test('keyFormatProblem accepts the shapes existing keys use', () => {
  for (const key of ['message_envelope', 'Ribbon_Bear', 'interior.test.photo_frame', 'basic-1', '']) {
    assert.equal(keyFormatProblem(key), null, key);
  }
});

test('keyFormatProblem rejects spaces, Korean and a leading symbol', () => {
  assert.match(keyFormatProblem('my sofa') ?? '', /띄어쓰기/);
  assert.ok(keyFormatProblem('소파'));
  assert.ok(keyFormatProblem('_sofa'));
});

test('rowsWithKey drops keys that only contain the search text', () => {
  const rows = [row(1, 'sofa', 'ko', '소파'), row(2, 'sofa_red', 'ko', '빨간 소파'), row(3, 'SOFA', 'en', 'Sofa')];
  assert.deepEqual(
    rowsWithKey(rows, 'sofa', { ignoreCase: false }).map((r) => r.id),
    [1],
  );
  assert.deepEqual(
    rowsWithKey(rows, 'sofa', { ignoreCase: true }).map((r) => r.id),
    [1, 3],
  );
});

test('latestByLocale keeps the newest row when a locale has two', () => {
  const rows = [row(1, 'k', 'ko', 'old', '2026-01-01T00:00:00Z'), row(2, 'k', 'ko', 'new', '2026-02-01T00:00:00Z')];
  assert.equal(latestByLocale(rows).ko?.id, 2);
  assert.equal(translationsFrom(latestByLocale(rows)).ko, 'new');
  assert.equal(translationsFrom(latestByLocale(rows)).en, '');
});

test('planTranslationWrites skips blanks, updates changes, leaves unchanged rows alone', () => {
  const existing = latestByLocale([row(1, 'k', 'ko', '소파 '), row(2, 'k', 'en', 'Sofa')]);
  const values = { ko: '소파', en: 'Couch ', ja: 'ソファ', es: '   ' };
  assert.deepEqual(planTranslationWrites(values, existing), [
    { kind: 'update', locale: 'en', value: 'Couch', id: 2 },
    { kind: 'create', locale: 'ja', value: 'ソファ' },
  ]);
});

test('planTranslationWrites only touches locales the admin edited', () => {
  // ja 는 화면을 연 뒤 다국어 메뉴에서 바뀌었다. 손대지 않았으니 되돌리지 않는다.
  const existing = latestByLocale([row(1, 'k', 'en', 'Sofa'), row(2, 'k', 'ja', 'new')]);
  assert.deepEqual(planTranslationWrites({ en: 'Couch' }, existing), [
    { kind: 'update', locale: 'en', value: 'Couch', id: 1 },
  ]);
});

test('rowsForKey prefers the exact-case row and falls back to a case-only match', () => {
  const rows = [row(1, 'Ribbon_Bear', 'ko', '리본 곰'), row(2, 'ribbon_bear', 'ko', '옛'), row(3, 'ribbon_bear', 'en', 'Bear')];
  const picked = rowsForKey(rows, 'Ribbon_Bear');
  assert.equal(picked.ko?.id, 1);
  assert.equal(picked.en?.id, 3);
});

test('planTranslationWrites does not delete a translation that was cleared', () => {
  const existing = latestByLocale([row(1, 'k', 'ko', '소파')]);
  assert.deepEqual(planTranslationWrites(emptyTranslations(), existing), []);
});
