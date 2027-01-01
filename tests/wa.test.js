import test from 'node:test';
import assert from 'node:assert/strict';
import { waNumber, waLink, orderMessage } from '../lib/wa.js';

test('nomor WhatsApp dari berbagai cara menulis', () => {
  for (const written of ['0812-3456-7890', '+62 812 3456 7890', '81234567890', '081234567890 / 0899']) {
    assert.equal(waNumber(written), '6281234567890', written);
  }
  assert.equal(waNumber('123'), '');
  assert.equal(waNumber(null), '');
});

test('pesan ke supplier menyapa namanya dan memuat barang', () => {
  const text = orderMessage({ store: 'Mulia Store', address: '', supplier: 'CV Beras', contact: '', items: [{ name: 'Beras', unit: 'kg', qty: '2,5' }, { name: 'Garam', unit: 'pcs', qty: '' }] });
  assert.match(text, /^Halo CV Beras,/);
  assert.match(text, /\* Beras — 2,5 kg\n\* Garam\n/);
  assert.doesNotMatch(text, /Alamat/);
  assert.ok(waLink('0812 3456 7890', 'a b').endsWith('/6281234567890?text=a%20b'));
});
