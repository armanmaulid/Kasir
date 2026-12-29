import './globals.css';

export const metadata = {
  title: 'Kasir Toko',
  description: 'Aplikasi kasir beras dan kebutuhan dapur'
};

// resizes-content: di Android, halaman mengecil saat keyboard muncul sehingga tombol bayar tidak tertutup.
export const viewport = { width: 'device-width', initialScale: 1, interactiveWidget: 'resizes-content' };

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
