import type { AdminSpecialQuestion } from '@/client/special-question';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SpecialQuestionFormValues,
  codePointLength,
  describeUnlock,
  filterQuestions,
  formProblems,
  missingLocales,
  serverRuleProblems,
  describeFormUnlock,
  effectiveValues,
  toCopyFormValues,
  toFormValues,
  toSpecialQuestionBody,
  unlockChanged,
} from './special-question-form';

const LOCALES = ['ko', 'en', 'zh', 'zhTw', 'ja', 'es', 'id'] as const;

function base(overrides: Partial<SpecialQuestionFormValues> = {}): SpecialQuestionFormValues {
  const values = toFormValues();
  values.imgUri = 'https://cdn.example.com/a.png';
  values.texts.ko = { title: '첫 데이트', tag: '기념일', lockGuide: '' };
  return { ...values, ...overrides };
}

function allTexts(values: SpecialQuestionFormValues) {
  for (const locale of LOCALES) values.texts[locale] = { title: `t-${locale}`, tag: `g-${locale}`, lockGuide: '' };
  return values;
}

const paths = (values: SpecialQuestionFormValues) => formProblems(values).map((p) => p.path.join('.'));

test('a minimal free text question passes', () => {
  assert.deepEqual(formProblems(base()), []);
});

test('ko title and tag are always required', () => {
  const values = base();
  values.texts.ko = { title: ' ', tag: '', lockGuide: '' };
  assert.deepEqual(paths(values), ['texts.ko.title', 'texts.ko.tag']);
});

test('a partly filled locale needs both title and tag even when unpublished', () => {
  const values = base();
  values.texts.en = { title: 'Date', tag: '', lockGuide: '' };
  assert.deepEqual(paths(values), ['texts.en.tag']);
});

test('publishing needs every locale', () => {
  const values = base({ isPublished: true });
  assert.equal(formProblems(values).length, 12);
  assert.deepEqual(formProblems(allTexts(values)), []);
});

test('lengths are counted in code points, so one emoji is one character', () => {
  assert.equal(codePointLength('🎄크리스마스'), 6);
  const values = base();
  values.texts.ko.tag = '🎄'.repeat(20);
  assert.deepEqual(formProblems(values), []);
  values.texts.ko.tag = '🎄'.repeat(21);
  assert.deepEqual(paths(values), ['texts.ko.tag']);
});

test('a free-period end needs a price, and start must be before end', () => {
  assert.deepEqual(paths(base({ freeUntil: '2026-12-31T23:59' })), ['priceCurrency']);
  assert.deepEqual(
    paths(
      base({ freeFrom: '2026-12-31T00:00', freeUntil: '2026-12-25T00:00', priceCurrency: 'heart', priceAmount: '500' }),
    ),
    ['freeUntil'],
  );
});

test('price and condition counts must be whole numbers in range', () => {
  const paid = { pricing: 'paid' as const, priceCurrency: 'star' as const };
  assert.deepEqual(paths(base({ ...paid, priceAmount: '0' })), ['priceAmount']);
  assert.deepEqual(paths(base({ ...paid, priceAmount: '1000001' })), ['priceAmount']);
  assert.deepEqual(paths(base({ ...paid, priceAmount: '1.5' })), ['priceAmount']);
  assert.deepEqual(paths(base({ condition: 'replyCount', conditionCount: '1001' })), ['conditionCount']);
  assert.deepEqual(paths(base({ condition: 'diaryCount', conditionCount: '10' })), []);
});

test('colors and image are checked', () => {
  assert.deepEqual(paths(base({ bgColor: '#FFF', pointColor: 'red', imgUri: 'http://x/a.png' })), [
    'imgUri',
    'bgColor',
    'pointColor',
  ]);
});

test('vote options: count, key shape, duplicate keys, ko label', () => {
  const values = base({ answerType: 'vote' });
  values.voteOptions[0].key = 'a';
  values.voteOptions[0].label.ko = '나';
  values.voteOptions[1].key = 'a';
  assert.deepEqual(paths(values), ['voteOptions.1.key', 'voteOptions.1.label.ko']);

  values.voteOptions = [values.voteOptions[0]];
  assert.deepEqual(paths(values), ['voteOptions']);

  values.voteOptions[0].key = 'Upper';
  assert.ok(paths(values).includes('voteOptions.0.key'));
});

test('vote option labels need every locale to publish', () => {
  const values = allTexts(base({ answerType: 'vote', isPublished: true }));
  values.voteOptions.forEach((option, i) => {
    option.key = `o${i}`;
    option.label.ko = `보기${i}`;
  });
  assert.equal(formProblems(values).length, 12);
});

test('the body drops empty locales and lockGuide, and sends null for unused blocks', () => {
  const values = base();
  values.texts.en = { title: 'Date', tag: 'Day', lockGuide: ' ' };
  values.texts.ja = { title: '', tag: '', lockGuide: '' };
  values.voteOptions[0].key = 'left-over';
  const body = toSpecialQuestionBody(values);
  assert.deepEqual(body.texts, { ko: { title: '첫 데이트', tag: '기념일' }, en: { title: 'Date', tag: 'Day' } });
  assert.equal(body.answerConfig, null);
  assert.equal(body.unlockCondition, null);
  assert.equal(body.priceCurrency, null);
  assert.equal(body.priceAmount, null);
  assert.equal(body.freeFrom, null);
  assert.equal('sortOrder' in body, false);
});

test('the body converts KST inputs to UTC and fills vote config', () => {
  const values = base({
    answerType: 'vote',
    freeFrom: '2026-12-25T00:00',
    freeUntil: '2026-12-26T00:00',
    priceCurrency: 'heart',
    priceAmount: '500',
    condition: 'replyCount',
    conditionCount: '10',
    sortOrder: '3',
    bgColor: '#ffeedd',
  });
  values.voteOptions[0] = { key: 'a', label: { ...values.voteOptions[0].label, ko: '가', en: 'A' }, locked: false };
  values.voteOptions[1] = { key: 'b', label: { ...values.voteOptions[1].label, ko: '나' }, locked: false };
  const body = toSpecialQuestionBody(values);
  assert.equal(body.freeFrom, '2026-12-24T15:00:00.000Z');
  assert.equal(body.freeUntil, '2026-12-25T15:00:00.000Z');
  assert.deepEqual(body.answerConfig, {
    version: 1,
    options: [
      { key: 'a', label: { ko: '가', en: 'A' } },
      { key: 'b', label: { ko: '나' } },
    ],
  });
  assert.deepEqual(body.unlockCondition, { type: 'replyCount', count: 10 });
  assert.equal(body.priceAmount, 500);
  assert.equal(body.sortOrder, 3);
  assert.equal(body.bgColor, '#FFEEDD');
});

const question = (overrides: Partial<AdminSpecialQuestion>): AdminSpecialQuestion => ({
  id: 1,
  answerType: 'vote',
  answerConfig: {
    version: 1,
    options: [
      { key: 'a', label: { ko: '가' } },
      { key: 'b', label: { ko: '나', en: 'B' } },
    ],
  },
  imgUri: 'https://cdn.example.com/a.png',
  bgColor: '#FFFFFF',
  pointColor: '#000000',
  texts: { ko: { title: '제목', tag: '태그', lockGuide: '안내' } },
  freeFrom: null,
  freeUntil: null,
  unlockCondition: null,
  priceCurrency: null,
  priceAmount: null,
  premiumOnly: false,
  sortOrder: 4,
  isPublished: true,
  publishedAt: '2026-12-20T00:00:00.000Z',
  openedSpaceCount: 0,
  createdAt: '2026-12-20T00:00:00.000Z',
  updatedAt: '2026-12-20T00:00:00.000Z',
  ...overrides,
});

test('form values round-trip a saved question', () => {
  const saved = question({
    freeFrom: '2026-12-24T15:00:00.000Z',
    freeUntil: '2026-12-25T15:00:00.000Z',
    priceCurrency: 'star',
    priceAmount: 100,
  });
  const body = toSpecialQuestionBody(toFormValues(saved));
  assert.equal(body.freeUntil, saved.freeUntil);
  assert.deepEqual(body.answerConfig, saved.answerConfig);
  assert.deepEqual(body.texts, saved.texts);
  assert.equal(body.freeFrom, saved.freeFrom);
  assert.equal(body.priceAmount, 100);
  assert.equal(body.sortOrder, 4);
});

test('options of an opened question are locked', () => {
  assert.deepEqual(
    toFormValues(question({ openedSpaceCount: 3 })).voteOptions.map((o) => o.locked),
    [true, true],
  );
  assert.deepEqual(
    toFormValues(question({ openedSpaceCount: 0 })).voteOptions.map((o) => o.locked),
    [false, false],
  );
});

test('describeUnlock covers the design cases', () => {
  const now = new Date('2026-12-20T00:00:00.000Z');
  assert.deepEqual(describeUnlock(question({}), now), ['완전 무료']);
  assert.deepEqual(describeUnlock(question({ freeFrom: '2026-12-24T15:00:00.000Z' }), now), [
    '무료: 2026.12.25 00:00부터',
  ]);
  assert.deepEqual(describeUnlock(question({ priceCurrency: 'heart', priceAmount: 500 }), now), ['유료: 하트 500']);
  assert.deepEqual(
    describeUnlock(
      question({ unlockCondition: { type: 'replyCount', count: 10 }, priceCurrency: 'star', priceAmount: 100 }),
      now,
    ),
    ['무료: 답변 10개', '결제로도 열림: 별 100'],
  );
  assert.deepEqual(
    describeUnlock(question({ freeUntil: '2026-12-19T15:00:00.000Z', priceCurrency: 'heart', priceAmount: 500 }), now),
    ['무료 기간 끝남 (2026.12.20 00:00)', '유료: 하트 500'],
  );
  assert.deepEqual(describeUnlock(question({ premiumOnly: true }), now), ['무료', '프리미엄 전용']);
});

test('serverRuleProblems splits rule errors and ignores shape errors', () => {
  const rule = {
    response: {
      status: 400,
      data: { code: 16, message: 'freeUntil: 끝 시각을 정하면 가격이 필요합니다\ntexts.en.title: 1–60자여야 합니다' },
    },
  };
  assert.deepEqual(serverRuleProblems(rule), [
    { field: 'freeUntil', text: 'freeUntil: 끝 시각을 정하면 가격이 필요합니다' },
    { field: 'texts', text: 'texts.en.title: 1–60자여야 합니다' },
  ]);
  assert.equal(serverRuleProblems({ response: { status: 400, data: { message: 'x', path: '$input.a' } } }), null);
  assert.equal(serverRuleProblems({ response: { status: 500, data: { code: 1, message: 'x' } } }), null);
});

test('a date with its time cleared is an error, not a silently dropped period', () => {
  assert.deepEqual(paths(base({ freeUntil: '2026-12-24T', priceCurrency: 'heart', priceAmount: '500' })), [
    'freeUntil',
  ]);
  assert.deepEqual(paths(base({ freeFrom: '2026-12-24T' })), ['freeFrom']);
});

test('sortOrder must fit a 32-bit integer', () => {
  assert.deepEqual(paths(base({ sortOrder: '2147483647' })), []);
  assert.deepEqual(paths(base({ sortOrder: '2147483648' })), ['sortOrder']);
  assert.deepEqual(paths(base({ sortOrder: '-1' })), ['sortOrder']);
});

test('missingLocales counts both texts and vote labels', () => {
  const full = Object.fromEntries(LOCALES.map((l) => [l, { title: 't', tag: 'g' }])) as AdminSpecialQuestion['texts'];
  const labels = { ko: 'x', en: 'x', zh: 'x', zhTw: 'x', ja: 'x', es: 'x', id: 'x' };
  const vote = question({
    texts: full,
    answerConfig: {
      version: 1,
      options: [
        { key: 'a', label: labels },
        { key: 'b', label: { ko: 'x', en: 'x', zh: 'x', zhTw: 'x', es: 'x', id: 'x' } },
      ],
    },
  });
  assert.deepEqual(missingLocales(vote), ['ja']);
  assert.deepEqual(missingLocales(question({ answerType: 'text', answerConfig: null, texts: full })), []);
  assert.deepEqual(missingLocales(question({ answerType: 'text', answerConfig: null })), [
    'en',
    'zh',
    'zhTw',
    'ja',
    'es',
    'id',
  ]);
});

test('filterQuestions splits published, unpublished and missing translations', () => {
  const full = Object.fromEntries(LOCALES.map((l) => [l, { title: 't', tag: 'g' }])) as AdminSpecialQuestion['texts'];
  const items = [
    question({ id: 1, answerType: 'text', answerConfig: null, texts: full, isPublished: true }),
    question({ id: 2, answerType: 'text', answerConfig: null, texts: full, isPublished: false }),
    question({ id: 3, answerType: 'text', answerConfig: null, isPublished: false }),
  ];
  const ids = (filter: Parameters<typeof filterQuestions>[1]) => filterQuestions(items, filter).map((q) => q.id);
  assert.deepEqual(ids('all'), [1, 2, 3]);
  assert.deepEqual(ids('published'), [1]);
  assert.deepEqual(ids('unpublished'), [2, 3]);
  assert.deepEqual(ids('missing'), [3]);
});

test('a copy starts unpublished, at the end, with editable vote options', () => {
  const values = toCopyFormValues(question({ openedSpaceCount: 5, isPublished: true, sortOrder: 2 }));
  assert.equal(values.isPublished, false);
  assert.equal(values.sortOrder, '');
  assert.deepEqual(
    values.voteOptions.map((o) => [o.key, o.locked]),
    [
      ['a', false],
      ['b', false],
    ],
  );
  assert.equal(values.texts.ko.title, '제목');
});

test('unlockChanged sees price, period, condition and premium changes only', () => {
  const saved = question({ freeUntil: '2026-12-24T15:00:00.000Z', priceCurrency: 'heart', priceAmount: 500 });
  const body = () => toSpecialQuestionBody(toFormValues(saved));
  assert.equal(unlockChanged(saved, body()), false);
  assert.equal(unlockChanged(saved, { ...body(), texts: { ko: { title: '새 제목', tag: '태그' } } }), false);
  assert.equal(unlockChanged(saved, { ...body(), priceAmount: 600 }), true);
  assert.equal(unlockChanged(saved, { ...body(), freeUntil: null }), true);
  assert.equal(unlockChanged(saved, { ...body(), unlockCondition: { type: 'diaryCount', count: 3 } }), true);
  assert.equal(unlockChanged(saved, { ...body(), premiumOnly: true }), true);
});

test('pricing mode comes from the saved question', () => {
  assert.equal(toFormValues().pricing, 'free');
  assert.equal(toFormValues(question({ priceCurrency: 'heart', priceAmount: 500 })).pricing, 'paid');
  assert.equal(
    toFormValues(
      question({ unlockCondition: { type: 'replyCount', count: 5 }, priceCurrency: 'heart', priceAmount: 5 }),
    ).pricing,
    'paid',
  );
  assert.equal(
    toFormValues(question({ freeUntil: '2026-12-25T15:00:00.000Z', priceCurrency: 'heart', priceAmount: 5 })).pricing,
    'free',
  );
});

test('paid sends only the price, and needs a currency', () => {
  const values = base({
    pricing: 'paid',
    freeFrom: '2026-12-25T00:00',
    freeUntil: '2026-12-26T00:00',
    priceCurrency: 'heart',
    priceAmount: '300',
  });
  const body = toSpecialQuestionBody(values);
  assert.equal(body.freeFrom, null);
  assert.equal(body.freeUntil, null);
  assert.equal(body.priceCurrency, 'heart');
  assert.equal(body.priceAmount, 300);
  assert.deepEqual(paths(base({ pricing: 'paid' })), ['priceCurrency']);
});

test('free with no end drops the price; free with an end keeps it as the after-period price', () => {
  const open = toSpecialQuestionBody(base({ freeFrom: '2026-12-25T00:00', priceCurrency: 'star', priceAmount: '9' }));
  assert.equal(open.freeFrom, '2026-12-24T15:00:00.000Z');
  assert.equal(open.priceCurrency, null);
  assert.equal(open.priceAmount, null);
  assert.deepEqual(paths(base({ priceCurrency: 'star', priceAmount: '0' })), []);

  const ending = toSpecialQuestionBody(
    base({ freeUntil: '2026-12-26T00:00', priceCurrency: 'star', priceAmount: '9' }),
  );
  assert.equal(ending.freeUntil, '2026-12-25T15:00:00.000Z');
  assert.equal(ending.priceCurrency, 'star');
  assert.equal(ending.priceAmount, 9);
});

test('switching pricing keeps the other inputs for switching back', () => {
  const values = base({ pricing: 'paid', freeFrom: '2026-12-25T00:00', priceCurrency: 'heart', priceAmount: '1' });
  assert.equal(effectiveValues(values).freeFrom, '');
  assert.equal(values.freeFrom, '2026-12-25T00:00');
  assert.equal(effectiveValues({ ...values, pricing: 'free' }).freeFrom, '2026-12-25T00:00');
});

test('the live unlock line does not call an unpriced paid question free', () => {
  const now = new Date('2026-12-20T00:00:00.000Z');
  assert.deepEqual(describeFormUnlock(base({ pricing: 'paid' }), now), ['유료: 가격을 정하면 여기에 보입니다.']);
  assert.deepEqual(describeFormUnlock(base({ pricing: 'paid', priceCurrency: 'star', priceAmount: '30' }), now), [
    '유료: 별 30',
  ]);
  assert.deepEqual(describeFormUnlock(base(), now), ['완전 무료']);
});
