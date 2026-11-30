import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveId, sampleBookFormSchema, toFormValues, toSampleBookBody } from './sample-book-form';

const base = toFormValues();

const errorsAt = (values: unknown, path: string) => {
  const result = sampleBookFormSchema.safeParse(values);
  return result.success ? [] : result.error.issues.filter((i) => i.path.join('.') === path).map((i) => i.message);
};

test('ko is required after trimming; other labels are optional', () => {
  assert.deepEqual(errorsAt({ ...base, label: { ...base.label, ko: '  ' } }, 'label.ko'), [
    '한국어 라벨을 입력하세요.',
  ]);
  assert.equal(sampleBookFormSchema.safeParse({ ...base, label: { ...base.label, ko: '가족' } }).success, true);
});

test('each label is at most 20 characters', () => {
  const ok = { ...base, label: { ...base.label, ko: 'a'.repeat(20), en: 'b'.repeat(20) } };
  assert.equal(sampleBookFormSchema.safeParse(ok).success, true);
  assert.deepEqual(errorsAt({ ...ok, label: { ...ok.label, en: 'b'.repeat(21) } }, 'label.en'), ['20자까지입니다.']);
  assert.deepEqual(errorsAt({ ...ok, label: { ...ok.label, ko: 'a'.repeat(21) } }, 'label.ko'), ['20자까지입니다.']);
});

test('uris must be empty or https', () => {
  const withKo = { ...base, label: { ...base.label, ko: '가족' } };
  assert.equal(
    sampleBookFormSchema.safeParse({ ...withKo, coverUri: ' https://cdn.example.com/a.png ' }).success,
    true,
  );
  for (const bad of ['http://cdn.example.com/a.json', 'cdn.example.com/a.json', 'https//x']) {
    assert.deepEqual(errorsAt({ ...withKo, innerLottieUri: bad }, 'innerLottieUri'), ['https 주소를 넣어 주세요.']);
  }
});

test('the body trims, drops empty optional labels and sends every uri, null when empty', () => {
  const body = toSampleBookBody({
    ...base,
    label: { ...base.label, ko: ' 가족 ', en: ' Family ', ja: '   ' },
    coverUri: ' https://cdn.example.com/cover.png ',
    innerLottieUri: '  ',
    isVisible: true,
  });
  assert.deepEqual(body, {
    label: { ko: '가족', en: 'Family' },
    coverUri: 'https://cdn.example.com/cover.png',
    coverLottieUri: null,
    innerLottieUri: null,
    paidInnerLottieUri: null,
    isVisible: true,
  });
});

test('form values start from a book, with missing labels and null uris as empty strings', () => {
  const values = toFormValues({
    id: 1,
    label: { ko: '연인', zhTw: '戀人' },
    coverUri: null,
    coverLottieUri: 'https://cdn.example.com/c.json',
    innerLottieUri: null,
    paidInnerLottieUri: null,
    order: 0,
    isVisible: true,
    createdAt: '',
    updatedAt: '',
  });
  assert.deepEqual(values.label, { ko: '연인', en: '', ja: '', zh: '', zhTw: '戀人', es: '', id: '' });
  assert.equal(values.coverUri, '');
  assert.equal(values.coverLottieUri, 'https://cdn.example.com/c.json');
  assert.equal(values.isVisible, true);
});

test('moveId swaps with the neighbour and leaves the edges alone', () => {
  assert.deepEqual(moveId([1, 2, 3], 2, -1), [2, 1, 3]);
  assert.deepEqual(moveId([1, 2, 3], 2, 1), [1, 3, 2]);
  assert.deepEqual(moveId([1, 2, 3], 1, -1), [1, 2, 3]);
  assert.deepEqual(moveId([1, 2, 3], 3, 1), [1, 2, 3]);
  assert.deepEqual(moveId([1, 2, 3], 9, 1), [1, 2, 3]);
});
