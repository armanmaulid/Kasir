import './globals.css';

export const metadata = {
  title: 'Kasir Toko',
  description: 'Aplikasi kasir beras dan kebutuhan dapur'
};

export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
