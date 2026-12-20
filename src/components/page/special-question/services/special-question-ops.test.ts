import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  OPEN_VIA_LABEL,
  canRefund,
  dailyChartSeries,
  formatCurrencyTotal,
  formatPaidTotals,
  purchaseSummary,
  refundReasonError,
  voteBars,
  spaceSpecialTitle,
} from './special-question-ops';

test('paid totals skip a zero currency and format with commas', () => {
  assert.equal(formatPaidTotals({ heart: 6000, star: 300 }), '하트 6,000 · 별 300');
  assert.equal(formatPaidTotals({ heart: 0, star: 300 }), '별 300');
  assert.equal(formatPaidTotals({ heart: 0, star: 0 }), null);
  assert.equal(formatPaidTotals(undefined), null);
});

test('purchase summary is null for an older server or when nothing was paid', () => {
  assert.equal(purchaseSummary({}), null);
  assert.equal(purchaseSummary({ purchaseOpenCount: 3 }), null);
  assert.equal(purchaseSummary({ purchaseOpenCount: 0, paidAmount: { heart: 0, star: 0 } }), null);
  assert.deepEqual(purchaseSummary({ purchaseOpenCount: 12, paidAmount: { heart: 6000, star: 300 } }), {
    count: '결제 12',
    paid: '하트 6,000 · 별 300',
  });
  // 전부 환불돼도 총액은 남고, 결제 수가 있으면 보인다.
  assert.deepEqual(purchaseSummary({ purchaseOpenCount: 1, paidAmount: { heart: 0, star: 0 } }), {
    count: '결제 1',
    paid: null,
  });
});

test('currency totals read as count and amount, or a dash when empty', () => {
  assert.equal(formatCurrencyTotal({ count: 0, amount: 0 }), '-');
  assert.equal(formatCurrencyTotal({ count: 12, amount: 6000 }), '12건 · 6,000');
});

test('vote bars take ko labels, keep order and round shares', () => {
  const config = {
    version: 1 as const,
    options: [
      { key: 'a', label: { ko: '사과' } },
      { key: 'b', label: { ko: '배' } },
    ],
  };
  const bars = voteBars(
    [
      { key: 'a', count: 1 },
      { key: 'b', count: 2 },
      { key: 'gone', count: 0 },
    ],
    config,
  );
  assert.deepEqual(
    bars.map((bar) => [bar.label, bar.count, bar.share]),
    [
      ['사과', 1, 33],
      ['배', 2, 67],
      ['gone', 0, 0],
    ],
  );
  assert.deepEqual(
    voteBars([{ key: 'a', count: 0 }], config).map((bar) => bar.share),
    [0],
  );
  assert.deepEqual(voteBars(null, config), []);
});

test('daily series keeps day order and labels MM.DD', () => {
  const series = dailyChartSeries([
    { date: '2026-12-19', free: 2, purchase: 1 },
    { date: '2026-12-20', free: 0, purchase: 3 },
  ]);
  assert.deepEqual(series.labels, ['12.19', '12.20']);
  assert.deepEqual(series.free, [2, 0]);
  assert.deepEqual(series.purchase, [1, 3]);
  assert.equal(series.total, 6);
});

test('refund reason is trimmed and counted in code points', () => {
  assert.equal(refundReasonError('   '), '사유를 넣어 주세요.');
  assert.equal(refundReasonError(' 실수로 결제 '), null);
  assert.equal(refundReasonError('가'.repeat(200)), null);
  assert.equal(refundReasonError('가'.repeat(201)), '200자까지입니다.');
  assert.equal(refundReasonError(`  ${'😀'.repeat(200)}  `), null);
});

test('only a paid, unrefunded purchase can be refunded', () => {
  const row = { openedVia: 'purchase' as const, refundedAt: null, paidCurrency: 'heart' as const, paidAmount: 300 };
  assert.equal(canRefund(row), true);
  assert.equal(canRefund({ ...row, refundedAt: '2026-12-20T00:00:00.000Z' }), false);
  assert.equal(canRefund({ ...row, openedVia: 'free', paidCurrency: null, paidAmount: null }), false);
  assert.equal(canRefund({ ...row, paidAmount: null }), false);
});

test('via labels', () => {
  assert.deepEqual(OPEN_VIA_LABEL, { free: '무료', purchase: '결제' });
});

test('an empty space-special title falls back to the question number', () => {
  assert.equal(spaceSpecialTitle({ title: '첫 데이트', questionId: 3 }), '첫 데이트');
  assert.equal(spaceSpecialTitle({ title: ' ', questionId: 3 }), '질문 #3');
});
