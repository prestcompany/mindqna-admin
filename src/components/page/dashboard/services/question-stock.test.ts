import assert from 'node:assert/strict';
import test from 'node:test';
import { questionStockLevel, remainingQuestions } from './question-stock';

test('30 or fewer questions left is danger', () => {
  assert.equal(questionStockLevel(470, 500), 'danger'); // 30 left
  assert.equal(questionStockLevel(500, 500), 'danger'); // 0 left
  assert.equal(questionStockLevel(520, 500), 'danger'); // over-issued
});

test('31 to 60 left is warning', () => {
  assert.equal(questionStockLevel(469, 500), 'warning'); // 31 left
  assert.equal(questionStockLevel(440, 500), 'warning'); // 60 left
});

test('more than 60 left is fine, whatever the percentage', () => {
  assert.equal(questionStockLevel(439, 500), null); // 61 left
  assert.equal(questionStockLevel(900, 1000), null); // 90% used but 100 left
});

test('a small target warns by count, not ratio', () => {
  assert.equal(questionStockLevel(0, 50), 'warning'); // 50 left, nothing used
  assert.equal(questionStockLevel(0, 20), 'danger');
});

test('no target means no warning', () => {
  assert.equal(questionStockLevel(0, 0), null);
});

test('remaining never goes below zero', () => {
  assert.equal(remainingQuestions(520, 500), 0);
});
