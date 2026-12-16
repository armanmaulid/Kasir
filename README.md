# Kasir Toko (Next.js + Neon + Vercel)

Aplikasi kasir untuk toko beras dan kebutuhan dapur. Data barang, stok, dan penjualan
disimpan di database Neon (Postgres), jadi stok sama di semua perangkat.

Fitur:
- **Login email & password** dengan sesi server (cookie HttpOnly, berlaku 12 jam) dan
  tombol Keluar. Tanpa login, semua data toko tertutup.
- Tampilan baru: sidebar di desktop, topbar ringkas di HP, kartu barang dan panel
  keranjang yang modern.
- **Halaman Produk & Paket** (menu sidebar / ikon topbar HP): tambah, edit, dan hapus
  barang maupun paket. Harga, satuan, dan stok barang bisa diubah langsung; isi dan harga
  paket juga bisa diedit. Perubahan langsung terlihat di kasir.
- Tambah barang (dengan stok), hapus barang, tambah stok dari halaman kasir.
- **Satuan bebas**: ketik sendiri (kg, kabba, karung, ikat, ...), tidak dibatasi pilihan.
- **Paket / set barang**: gabungkan beberapa barang dengan satu harga (mis. Paket Bumbu
  Dapur). Stok paket dihitung dari stok barang isinya, dan saat paket terjual stok tiap
  barang isi ikut berkurang.
- **Info Toko**: nama toko (MULIA STORE), deskripsi jualan, dan nomor kontak. Bisa diubah
  lewat tombol "Info Toko", tampil di atas aplikasi dan di struk.
- Keranjang, total, input uang diterima, kembalian, rekap penjualan hari ini.
- **Struk** berisi nomor transaksi, tanggal, dan jam, dengan tombol Cetak.
- **Riwayat & Rekap** (menu di sidebar / ikon di topbar HP): rekap omzet harian,
  mingguan, bulanan, dan tahunan. Ketuk satu periode untuk melihat transaksinya, ketuk
  transaksi untuk melihat isinya, lalu "Lihat struk" untuk membuka struknya lagi.
- Stok berkurang otomatis saat checkout dan tidak bisa minus.

## 1. Siapkan database Neon

1. Buka https://neon.tech, buat akun dan project baru.
2. Di dashboard project, klik **Connect**, pilih **Pooled connection**, lalu salin
   connection string (`postgresql://...`).

Tabel dibuat otomatis saat aplikasi pertama kali dipakai. `schema.sql` hanya referensi.

## 2. Deploy ke Vercel

1. Taruh folder ini di repo GitHub (jangan ikut mengunggah `node_modules` dan `.env.local`).
2. Di https://vercel.com pilih **Add New → Project**, impor repo tersebut.
3. Sebelum klik Deploy, isi **Environment Variables**:
   - `DATABASE_URL` = connection string dari Neon
   - `APP_EMAIL` = email untuk login kasir (wajib)
   - `APP_PASSWORD` = password untuk login kasir, gunakan yang kuat (wajib)
   - `SESSION_HOURS` = lama sesi login dalam jam (opsional, default 12)
   - `STORE_TZ` = `Asia/Makassar` (opsional, untuk rekap "hari ini")
4. Klik **Deploy**.

Alternatif: di Vercel, tab **Storage → Neon** (Marketplace) bisa menghubungkan Neon dan
mengisi `DATABASE_URL` otomatis.

## Jalan di komputer sendiri

```bash
cp .env.example .env.local   # lalu isi DATABASE_URL, APP_EMAIL, APP_PASSWORD
npm install
npm run dev                  # buka http://localhost:3000
```

## Catatan

- Sinkronisasi antar perangkat memakai pembaruan tiap 5 detik (polling), bukan push
  realtime. Cukup untuk kasir toko.
- Checkout memeriksa stok, mengurangi stok, dan menyimpan penjualan dalam satu perintah
  SQL, dan harga diambil dari database. Jadi dua kasir yang checkout bersamaan tidak
  membuat stok minus.
- Tanggal dan jam mengikuti zona waktu toko (`STORE_TZ`, bawaan Asia/Makassar). Minggu
  dihitung mulai hari Senin. Periode yang tidak ada penjualannya tidak ditampilkan.
- Barang yang menjadi isi sebuah paket tidak bisa dihapus sebelum paketnya dihapus.
- Paket hanya bisa dibuat dan dihapus (belum ada edit). Untuk mengubah isi, hapus lalu buat ulang.
- Menghapus barang tidak menghapus riwayat penjualan lama (nama dan harga tersimpan di
  struk penjualan).
- Login memakai satu akun kasir dari environment variable `APP_EMAIL` dan `APP_PASSWORD`.
  Setelah 8 kali gagal dalam 10 menit, percobaan login dari perangkat itu dikunci sementara.
  Untuk mengganti email/password, ubah nilainya lalu restart (lokal) atau redeploy (Vercel).
  Semua sesi lama tetap tersimpan di tabel `sessions` sampai kedaluwarsa; menekan Keluar
  langsung menghapus sesi di server.
- Sesi disimpan di cookie `HttpOnly` + `SameSite=Strict`, dan otomatis memakai flag `Secure`
  saat diakses lewat HTTPS. Login ini belum membedakan hak akses per pengguna.
