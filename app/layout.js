// Urutan berkas gaya menentukan aturan mana yang menang: jangan diacak.
import WaveBackground from '@/components/WaveBackground.js';
import '@/styles/base.css';
import '@/styles/shell.css';
import '@/styles/components.css';
import '@/styles/pos.css';
import '@/styles/history.css';
import '@/styles/manage.css';
import '@/styles/shop.css';
import '@/styles/receipt.css';
import '@/styles/login.css';
import '@/styles/print.css';

export const metadata = {
  title: 'Kasir Toko',
  description: 'Aplikasi kasir beras dan kebutuhan dapur',
  appleWebApp: { capable: true, title: 'Mulia Store', statusBarStyle: 'default' }
};

// resizes-content: di Android, halaman mengecil saat keyboard muncul sehingga tombol bayar tidak tertutup.
export const viewport = { width: 'device-width', initialScale: 1, interactiveWidget: 'resizes-content', themeColor: '#dce6fd' };

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>
        <WaveBackground />
        {children}
      </body>
    </html>
  );
}
