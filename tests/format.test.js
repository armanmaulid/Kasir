import test from 'node:test';
import assert from 'node:assert/strict';
import { rp, fmtQty, fmtTime, periodLabel } from '../lib/format.js';

test('rupiah dan jumlah', () => {
  assert.equal(rp(17000.4), 'Rp 17.000');
  assert.equal(fmtQty(0.5), '0,5');
  assert.equal(fmtQty('1500'), '1.500');
});

test('jam mengikuti teks dari server, tanpa geser zona waktu', () => {
  assert.equal(fmtTime('2027-01-01T08:05:00'), '08:05');
  assert.equal(fmtTime(''), '');
});

test('label periode', () => {
  assert.equal(periodLabel('year', '2027-01-01'), '2027');
  assert.equal(periodLabel('month', '2027-01-01'), 'Januari 2027');
});
