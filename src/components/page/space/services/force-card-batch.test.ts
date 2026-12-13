import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FORCE_CARD_MAX_COUNT, forceCreateCards, parseForceCardCount } from './force-card-batch';

test('parseForceCardCount accepts whole numbers from 1 to the max', () => {
  assert.equal(parseForceCardCount('1'), 1);
  assert.equal(parseForceCardCount(' 17 '), 17);
  assert.equal(parseForceCardCount(String(FORCE_CARD_MAX_COUNT)), FORCE_CARD_MAX_COUNT);
});

test('parseForceCardCount rejects zero, over the max, decimals, signs and text', () => {
  for (const raw of ['', ' ', '0', String(FORCE_CARD_MAX_COUNT + 1), '2.5', '-3', '+3', '1e1', 'abc']) {
    assert.equal(parseForceCardCount(raw), null, raw);
  }
});

test('forceCreateCards issues one at a time, in order, and reports progress', async () => {
  let running = 0;
  let order = 10;
  const progress: number[] = [];
  const result = await forceCreateCards(
    3,
    async () => {
      running += 1;
      assert.equal(running, 1, 'calls must not overlap');
      await new Promise((resolve) => setTimeout(resolve, 1));
      running -= 1;
      order += 1;
      return { cardId: order * 100, order };
    },
    (done) => progress.push(done),
  );

  assert.deepEqual(
    result.issued.map((card) => card.order),
    [11, 12, 13],
  );
  assert.equal(result.error, null);
  assert.deepEqual(progress, [1, 2, 3]);
});

test('forceCreateCards stops at the first failure and keeps what was already issued', async () => {
  let calls = 0;
  const failure = new Error('no template');
  const result = await forceCreateCards(5, async () => {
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
