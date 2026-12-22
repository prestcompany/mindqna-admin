import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  clipSegments,
  countSegmentOrders,
  describeIncluded,
  formatSegments,
  orderSegments,
  readOrderSegments,
} from './order-ranges';

test('readOrderSegments reads the canonical text the server sends', () => {
  assert.deepEqual(readOrderSegments('1-97,100,108-140'), [
    { startOrder: 1, endOrder: 97 },
    { startOrder: 100, endOrder: 100 },
    { startOrder: 108, endOrder: 140 },
  ]);
  assert.deepEqual(readOrderSegments('1-30'), [{ startOrder: 1, endOrder: 30 }]);
});

test('readOrderSegments returns null for missing or malformed text', () => {
  for (const raw of [null, undefined, '', 'abc', '1-10,', '1~10']) {
    assert.equal(readOrderSegments(raw), null, String(raw));
  }
});

test('orderSegments falls back to one startOrder-endOrder block without ranges', () => {
  assert.deepEqual(orderSegments({ startOrder: 1, endOrder: 30 }), [{ startOrder: 1, endOrder: 30 }]);
  assert.deepEqual(orderSegments({ ranges: '', startOrder: 1, endOrder: 30 }), [{ startOrder: 1, endOrder: 30 }]);
  assert.equal(orderSegments({ ranges: null, startOrder: null, endOrder: null }), null);
  assert.deepEqual(orderSegments({ ranges: '1-2,5', startOrder: 1, endOrder: 5 }), [
    { startOrder: 1, endOrder: 2 },
    { startOrder: 5, endOrder: 5 },
  ]);
});

test('clipSegments, countSegmentOrders and formatSegments', () => {
  const segments = readOrderSegments('1-97,100,108-140')!;
  assert.equal(countSegmentOrders(segments), 131);
  assert.equal(formatSegments(segments), '1~97, 100, 108~140');
  assert.equal(formatSegments(clipSegments(segments, 120)), '1~97, 100, 108~120');
  assert.equal(formatSegments(clipSegments(segments, 99)), '1~97');
});

test('describeIncluded cuts the segments at the export end', () => {
  assert.equal(
    describeIncluded({ ranges: '1-97,100,108-140', startOrder: 1, endOrder: 140, exportEnd: 120 }),
    '1~97, 100, 108~120',
  );
  assert.equal(describeIncluded({ startOrder: 1, endOrder: 30, exportEnd: 28 }), '1~28');
  assert.equal(describeIncluded({ startOrder: 1, endOrder: 30, exportEnd: null }), null);
});
