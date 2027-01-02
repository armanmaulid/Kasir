// Pilihan urutan barang, dipakai kasir dan toko online. [kunci, label lengkap, label pendek]
export const SORTS = [
  ['az', 'Nama A–Z', 'A–Z'],
  ['za', 'Nama Z–A', 'Z–A'],
  ['murah', 'Harga termurah', 'Termurah'],
  ['mahal', 'Harga termahal', 'Termahal'],
  ['baru', 'Barang terbaru', 'Terbaru'],
  ['lama', 'Barang terlama', 'Terlama']
];

const byName = (a, b) => a.name.localeCompare(b.name, 'id', { numeric: true, sensitivity: 'base' });
// added = waktu barang dibuat. Kalau sama persis, nomor urut yang menentukan.
const byAge = (a, b) => (a.added - b.added) || (Number(a.id) - Number(b.id));

const COMPARE = {
  az: byName,
  za: (a, b) => byName(b, a),
  murah: (a, b) => (a.price - b.price) || byName(a, b),
  mahal: (a, b) => (b.price - a.price) || byName(a, b),
  baru: (a, b) => byAge(b, a),
  lama: byAge
};

export const isSort = (key) => Object.hasOwn(COMPARE, key);
export const sortEntries = (list, key) => [...list].sort(COMPARE[isSort(key) ? key : 'az']);
