import test from 'node:test';
import assert from 'node:assert/strict';
import { parseItems, parseProduct, parseBundle, requestIdOf, parseShopOptions } from '../server/validate.js';

test('isi keranjang yang tidak masuk akal ditolak', () => {
  assert.deepEqual(parseItems([{ type: 'product', id: 3, qty: '0.5' }]), [{ type: 'product', id: '3', qty: 0.5 }]);
  for (const bad of [[], [{ type: 'product', id: 'x', qty: 1 }], [{ type: 'product', id: 1, qty: -1 }], [{ type: 'bundle', id: 1, qty: 1.5 }]]) {
    assert.equal(parseItems(bad), null);
  }
});

test('nomor percobaan', () => {
  assert.equal(requestIdOf('a'.repeat(16)), 'a'.repeat(16));
  assert.equal(requestIdOf('pendek'), null);
  assert.equal(requestIdOf("x' OR 1=1 --------"), null);
});

test('barang: bawaan diisi, link foto harus https', () => {
  const p = parseProduct({ name: ' Gula ', price: '15000', stock: '3' });
  assert.deepEqual([p.name, p.unit, p.min_stock, p.visible], ['Gula', 'pcs', 5, true]);
  assert.throws(() => parseProduct({ name: 'Gula', price: 1, stock: 1, image_url: 'javascript:alert(1)' }), /https/);
  assert.throws(() => parseProduct({ name: '', price: 1, stock: 1 }), /Nama/);
});

test('barang yang sama di satu paket digabung', () => {
  const b = parseBundle({ name: 'Paket', price: 1, items: [{ product_id: 1, qty: 1 }, { product_id: 1, qty: 2 }] });
  assert.deepEqual(b.items, [{ product_id: '1', qty: 3 }]);
});

test('toko online: minimal satu cara ambil dan bayar, rekening harus lengkap', () => {
  const open = { pickup_on: true, delivery_on: false, cash_on: false, transfer_on: true };
  const s = parseShopOptions({ ...open, accounts: [{ bank: ' BCA ', number: '123 456 7890', holder: 'Rina' }, { bank: '', number: '', holder: '' }] });
  assert.deepEqual(s.accounts, [{ bank: 'BCA', number: '123 456 7890', holder: 'Rina' }]);
  assert.equal(s.delivery_on, false);
  assert.throws(() => parseShopOptions({ ...open, pickup_on: false }), /ambil di toko atau diantar/);
  assert.throws(() => parseShopOptions({ ...open, transfer_on: false }), /tunai atau transfer/);
  assert.throws(() => parseShopOptions({ ...open, accounts: [{ bank: 'BCA', number: 'abc' }] }), /nomornya/);
});
