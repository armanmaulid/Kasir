// Daftar halaman staf. Menu, judul, subjudul, dan hak akses diambil dari sini.
// admin = hanya admin, bare = tanpa bilah judul.
export const NAV = [
  { key: 'kasir', href: '/', icon: 'store', label: 'Kasir', short: 'Kasir', bare: true },
  { key: 'pesanan', href: '/pesanan', icon: 'receipt', label: 'Pesanan online', short: 'Pesanan', subtitle: 'Pesanan dari toko online' },
  { key: 'riwayat', href: '/riwayat', icon: 'chart', label: 'Riwayat', short: 'Riwayat', title: 'Riwayat & Rekap', subtitle: 'Ringkasan penjualan toko' }
];

export const MANAGE = [
  { key: 'produk', href: '/produk', icon: 'box', label: 'Produk & paket', hint: 'Harga, stok, foto, dan paket', title: 'Produk & Paket', subtitle: 'Kelola produk & paket', admin: true },
  { key: 'supplier', href: '/supplier', icon: 'truck', label: 'Supplier', hint: 'Kontak pemasok dan pesan stok', subtitle: 'Kontak pemasok dan pesan stok', admin: true },
  { key: 'pengguna', href: '/pengguna', icon: 'users', label: 'Pengguna', hint: 'Akun admin dan kasir', subtitle: 'Akun admin dan kasir', admin: true }
];

const KELOLA = { key: 'kelola', href: '/kelola' };

export const pageOf = (path) => [...NAV, ...MANAGE, KELOLA].find((p) => p.href === path) || NAV[0];
