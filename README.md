# Kasir Toko (Next.js + Neon + Vercel)

Aplikasi kasir untuk toko beras dan kebutuhan dapur. Data barang, stok, dan penjualan
disimpan di database Neon (Postgres), jadi stok sama di semua perangkat.

Fitur:
- **Akun per orang** dengan peran admin atau kasir; admin menambah/menghapus akun di menu **Pengguna**.
  Kasir hanya berjualan, melihat riwayat, dan menyelesaikan pesanan online.
- **Supplier**, deskripsi, barcode, foto, harga beli, dan batas stok menipis per barang.
- **Toko online** di `/belanja` dan menu **Pesanan Online** untuk staf.
- Admin bisa membuka atau menutup ambil di toko, pengantaran, tunai, dan transfer, serta mengisi rekening/e-wallet (Kelola toko, **Pengaturan toko online**).
- Barang bisa diurutkan menurut nama, harga, atau waktu ditambahkan, di kasir dan toko online.
- **Ringkasan admin** di Riwayat: penjualan per kasir, laba kotor, stok menipis; transaksi bisa dibatalkan.
- **Login email & password** dengan sesi server (cookie HttpOnly, berlaku 12 jam) dan
  tombol Keluar. Tanpa login, semua data toko tertutup.
- Sidebar di komputer, menu bawah di HP. Lebar sidebar dan keranjang bisa digeser dengan
  menarik garis tepinya (klik dua kali untuk ukuran awal); sidebar bisa diciutkan jadi ikon saja.
- **Halaman Produk & Paket** (Kelola toko → Produk & paket): tambah, edit, dan hapus
  barang maupun paket. Harga, satuan, dan stok barang bisa diubah langsung; isi dan harga
  paket juga bisa diedit. Perubahan langsung terlihat di kasir.
- Tambah barang (dengan stok), hapus barang, dan tambah stok di halaman Produk & Paket.
- **Satuan bebas**: ketik sendiri (kg, kabba, karung, ikat, ...), tidak dibatasi pilihan.
- **Paket / set barang**: gabungkan beberapa barang dengan satu harga (mis. Paket Bumbu
  Dapur). Stok paket dihitung dari stok barang isinya, dan saat paket terjual stok tiap
  barang isi ikut berkurang.
- **Info Toko**: nama toko (MULIA STORE), deskripsi jualan, dan nomor kontak. Bisa diubah
  lewat tombol "Info Toko", tampil di atas aplikasi dan di struk.
- Keranjang, total, input uang diterima, kembalian, rekap penjualan hari ini.
- **Struk** berisi nomor transaksi, tanggal, dan jam, dengan tombol Cetak.
- **Riwayat & Rekap** (menu Riwayat): rekap omzet harian,
  mingguan, bulanan, dan tahunan. Ketuk satu periode untuk melihat transaksinya, ketuk
  transaksi untuk melihat isinya, lalu "Lihat struk" untuk membuka struknya lagi.
- Stok berkurang otomatis saat checkout dan tidak bisa minus.

## 1. Siapkan database Neon

1. Buka https://neon.tech, buat akun dan project baru.
2. Di dashboard project, klik **Connect**, pilih **Pooled connection**, lalu salin
   connection string (`postgresql://...`).

Tabel dibuat otomatis saat aplikasi pertama kali dipakai (`server/schema.js`).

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

## Struktur kode

| Folder | Isi |
| --- | --- |
| `app/(staff)/` | Halaman staf (perlu login). Satu folder per menu; komponen khusus halaman ada di folder yang sama, layar kasir di `_kasir/`. |
| `app/belanja/` | Toko online untuk pelanggan. |
| `app/api/` | API. Tiap berkas hanya memeriksa kiriman lalu memanggil `server/`. |
| `components/` | Komponen tampilan yang dipakai lebih dari satu halaman. |
| `client/` | Kode browser tanpa tampilan: panggilan API, cache, keranjang, lebar panel. |
| `lib/` | Aturan dan format yang dipakai browser maupun server (stok paket, rupiah, struk, pesan WA). |
| `server/` | Database, login, hak akses, dan query. Jangan diimpor dari komponen. |
| `styles/` | CSS per bagian. Urutan impornya ada di `app/layout.js`. Warna dan sudut tema ada di awal `base.css`; warna latar bergelombang di `components/WaveBackground.js`. |
| `tests/` | Tes aturan di `lib/` dan `server/validate.js`: `npm test`. |

Menambah halaman staf: buat `app/(staff)/nama/page.js` lalu daftarkan di `components/nav.js`.
Menambah API: pakai `publicRoute`, `staffRoute`, atau `adminRoute` dari `server/http.js`.
Menambah kolom barang: `server/schema.js`, lalu `PRODUCT_FIELDS` di `server/catalog.js` dan
`parseProduct` di `server/validate.js`.

## Catatan

- Sinkronisasi antar perangkat memakai pembaruan tiap 10 detik (polling) selama aplikasi
  terbuka di layar, bukan push realtime. Data hanya dikirim ulang kalau ada yang berubah.
- Checkout memeriksa stok, mengurangi stok, dan menyimpan penjualan dalam satu perintah
  SQL, dan harga diambil dari database. Jadi dua kasir yang checkout bersamaan tidak
  membuat stok minus.
- Tanggal dan jam mengikuti zona waktu toko (`STORE_TZ`, bawaan Asia/Makassar). Minggu
  dihitung mulai hari Senin. Periode yang tidak ada penjualannya tidak ditampilkan.
- Barang yang menjadi isi sebuah paket tidak bisa dihapus sebelum paketnya dihapus.
- Menghapus barang tidak menghapus riwayat penjualan lama (nama dan harga tersimpan di
  struk penjualan).
- `APP_EMAIL` dan `APP_PASSWORD` hanya membuat admin pertama. Setelah itu ganti password di menu
  Pengguna. Setelah 8 kali gagal dalam 10 menit, login email itu dari jaringan tersebut dikunci sementara.
- Toko online terbuka untuk umum dan langsung memesan stok. Dibatasi 5 pesanan per 10 menit per
  jaringan; pesanan iseng dibatalkan admin.
- Transaksi yang dibuat sebelum pembaruan ini tidak bisa dibatalkan dan tidak punya nama kasir.
- Sesi disimpan di cookie `HttpOnly` + `SameSite=Strict`, dan otomatis memakai flag `Secure`
  saat diakses lewat HTTPS.
