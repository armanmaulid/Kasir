import test from 'node:test';
import assert from 'node:assert/strict';
import { sortEntries } from '../lib/sort.js';

const items = [
  { id: '1', name: 'beras 10 kg', price: 150000, added: 100 },
  { id: '2', name: 'Beras 5 kg', price: 75000, added: 300 },
  { id: '3', name: 'Gula', price: 17000, added: 200 }
];
const names = (key) => sortEntries(items, key).map((x) => x.id).join('');

test('urutan nama, harga, dan umur barang', () => {
  assert.equal(names('az'), '213'); // 5 kg sebelum 10 kg, huruf besar-kecil diabaikan
  assert.equal(names('za'), '312');
  assert.equal(names('murah'), '321');
  assert.equal(names('mahal'), '123');
  assert.equal(names('baru'), '231');
  assert.equal(names('lama'), '132');
  assert.equal(names('tidak-ada'), '213');
  assert.deepEqual(items.map((x) => x.id), ['1', '2', '3']); // daftar asli tidak diubah
});
