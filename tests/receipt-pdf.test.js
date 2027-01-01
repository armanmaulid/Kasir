import test from 'node:test';
import assert from 'node:assert/strict';
import { PAPERS, receiptLines, receiptPdf } from '../lib/receipt-pdf.js';

const data = {
  store: { name: 'Mulia Store', address: 'Jl. Merdeka 1', phone: '0812' },
  sale: { id: '7', at: '2027-01-01T09:00:00', total: 200000, payment: 'tunai', items: Array.from({ length: 100 }, (_, i) => ({ name: 'Barang dengan nama yang cukup panjang ' + i, unit: 'pcs', qty: 2, price: 1000 })) },
  paid: 200000
};

test('tidak ada baris struk yang melebihi lebar kertas', () => {
  for (const mm of Object.keys(PAPERS)) {
    for (const line of receiptLines(data, Number(mm))) assert.ok((line.text || '').length <= PAPERS[mm].cols, line.text);
  }
});

test('PDF daftar panjang tetap satu berkas yang sah', async () => {
  const out = receiptPdf(data, 58);
  const bytes = Buffer.from(out instanceof Blob ? await out.arrayBuffer() : out);
  assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
  assert.match(bytes.toString('latin1'), /%%EOF\s*$/);
});
