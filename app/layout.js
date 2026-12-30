import './globals.css';

export const metadata = {
  title: 'Kasir Toko',
  description: 'Aplikasi kasir beras dan kebutuhan dapur',
  appleWebApp: { capable: true, title: 'Mulia Store', statusBarStyle: 'default' }
};

// resizes-content: di Android, halaman mengecil saat keyboard muncul sehingga tombol bayar tidak tertutup.
export const viewport = { width: 'device-width', initialScale: 1, interactiveWidget: 'resizes-content', themeColor: '#123d28' };

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
