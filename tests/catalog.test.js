import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleStock, byIdOf, catalogEntries, countLow, lowText, unsold } from '../lib/catalog.js';

const product = (id, extra) => ({ id, name: 'Barang ' + id, price: 1000, unit: 'pcs', stock: 10, min_stock: 5, barcode: '', description: '', image_url: '', ...extra });

test('stok paket mengikuti isi yang paling sedikit', () => {
  const byId = byIdOf([product('1', { stock: 1.5 }), product('2', { stock: 9 })]);
  assert.equal(bundleStock({ items: [{ product_id: '1', qty: 0.5 }, { product_id: '2', qty: 2 }] }, byId), 3);
  assert.equal(bundleStock({ items: [{ product_id: '9', qty: 1 }] }, byId), 0);
  assert.equal(bundleStock({ items: [] }, byId), 0);
});

test('barang habis dan menipis dihitung terpisah', () => {
  const low = countLow([product('1', { stock: 0 }), product('2', { stock: 5 }), product('3', { stock: 6 })]);
  assert.deepEqual(low, { habis: 1, menipis: 1 });
  assert.equal(lowText(low), '1 habis · 1 menipis');
  assert.equal(lowText({ habis: 0, menipis: 2 }), '2 menipis');
});

test('barang dan paket jadi satu bentuk dengan kunci keranjang', () => {
  const { byKey } = catalogEntries(
    [product('1', { unit: 'kg', barcode: 'AB-1' })],
    [{ id: '1', name: 'Paket', price: 5000, items: [{ product_id: '1', qty: 0.5 }] }]);
  assert.equal(byKey['p:1'].step, 0.5);
  assert.equal(byKey['p:1'].barcode, 'ab-1');
  assert.equal(byKey['b:1'].max, 20);
  assert.equal(byKey['b:1'].contents, '0,5 kg Barang 1');
});

test('sisa keranjang setelah sebagian ternyata sudah tercatat', () => {
  const keyOf = (it) => it.type + ':' + it.id;
  const left = unsold({ 'product:1': 2.5, 'product:2': 1 }, [{ type: 'product', id: '1', qty: 2.2 }, { type: 'product', id: '2', qty: 3 }], keyOf);
  assert.deepEqual(left, { 'product:1': 0.3 });
});
