import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FORCE_CARD_MAX_COUNT, forceCreateCardsUntil, parseForceCardTarget } from './force-card-batch';

test('parseForceCardTarget accepts card numbers above the current one, up to current + max', () => {
  assert.equal(parseForceCardTarget('18', 17), 18);
  assert.equal(parseForceCardTarget(' 20 ', 17), 20);
  assert.equal(parseForceCardTarget(String(17 + FORCE_CARD_MAX_COUNT), 17), 17 + FORCE_CARD_MAX_COUNT);
  assert.equal(parseForceCardTarget('1', 0), 1);
});

test('parseForceCardTarget rejects the current number and below, over the max, decimals, signs and text', () => {
  for (const raw of [
    '',
    ' ',
    '0',
    '16',
    '17',
    String(17 + FORCE_CARD_MAX_COUNT + 1),
    '18.5',
    '-18',
    '+18',
    '1e2',
    'abc',
  ]) {
    assert.equal(parseForceCardTarget(raw, 17), null, raw);
  }
});

test('forceCreateCardsUntil issues one at a time until the target number and reports each number', async () => {
  let running = 0;
  let order = 10;
  const progress: number[] = [];
  const result = await forceCreateCardsUntil(
    13,
    10,
    async () => {
      running += 1;
      assert.equal(running, 1, 'calls must not overlap');
      await new Promise((resolve) => setTimeout(resolve, 1));
      running -= 1;
      order += 1;
      return { cardId: order * 100, order };
    },
    (last) => progress.push(last),
  );

  assert.deepEqual(
    result.issued.map((card) => card.order),
    [11, 12, 13],
  );
  assert.equal(result.error, null);
  assert.deepEqual(progress, [11, 12, 13]);
});

test('forceCreateCardsUntil stops at the target even when another card slipped in meanwhile', async () => {
  // 자동 발급이 #11 을 먼저 냈다면 강제 발급은 #12 부터 나온다. 목표 #13 에서 멈춰야 한다.
  let order = 11;
  const result = await forceCreateCardsUntil(13, 10, async () => {
    order += 1;
    return { cardId: order, order };
  });

  assert.deepEqual(
    result.issued.map((card) => card.order),
    [12, 13],
  );
});

test('forceCreateCardsUntil never calls more than the max and reports the unreached target', async () => {
  let calls = 0;
  const result = await forceCreateCardsUntil(15, 10, async () => {
    calls += 1;
    return { cardId: calls, order: 10 };
  });

  assert.equal(calls, FORCE_CARD_MAX_COUNT);
  assert.ok(result.error instanceof Error);
});

test('forceCreateCardsUntil stops at the first failure and keeps what was already issued', async () => {
  let calls = 0;
  const failure = new Error('no template');
  const result = await forceCreateCardsUntil(5, 0, async () => {
    calls += 1;
    if (calls === 3) throw failure;
    return { cardId: calls, order: calls };
  });

  assert.equal(calls, 3);
  assert.deepEqual(
    result.issued.map((card) => card.order),
    [1, 2],
  );
  assert.equal(result.error, failure);
});
