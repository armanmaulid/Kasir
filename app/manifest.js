// Supaya bisa "Tambahkan ke layar utama" di HP dan terbuka penuh seperti aplikasi.
export default function manifest() {
  return {
    name: 'Mulia Store Kasir',
    short_name: 'Mulia Store',
    start_url: '/',
    display: 'standalone',
    background_color: '#eef1fc',
    theme_color: '#dce6fd',
    lang: 'id',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };
}
