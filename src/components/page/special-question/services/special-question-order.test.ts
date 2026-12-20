import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveItem, orderChanged, sortForReorder } from './special-question-order';

test('reorder starts from sortOrder, then id', () => {
  const items = [
    { id: 3, sortOrder: 1 },
    { id: 2, sortOrder: 0 },
    { id: 1, sortOrder: 1 },
  ];
  assert.deepEqual(
    sortForReorder(items).map((item) => item.id),
    [2, 1, 3],
  );
  assert.deepEqual(
    items.map((item) => item.id),
    [3, 2, 1],
  );
});

test('moveItem swaps with the neighbour and ignores the edges', () => {
  const ids = [1, 2, 3];
  assert.deepEqual(moveItem(ids, 1, -1), [2, 1, 3]);
  assert.deepEqual(moveItem(ids, 1, 1), [1, 3, 2]);
  assert.equal(moveItem(ids, 0, -1), ids);
  assert.equal(moveItem(ids, 2, 1), ids);
  assert.deepEqual(ids, [1, 2, 3]);
});

test('orderChanged notices a move and a move back', () => {
  const before = [1, 2, 3];
  const moved = moveItem(before, 0, 1);
  assert.equal(orderChanged(before, moved), true);
  assert.equal(orderChanged(before, moveItem(moved, 1, -1)), false);
  assert.equal(orderChanged(before, [...before]), false);
});
