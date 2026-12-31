// Pesan WhatsApp ke supplier. wa.me membuka chat dengan pesan sudah terisi; pengirimnya tetap menekan Kirim.

// "0812-3456 789", "+62 812...", "812..." menjadi 62812...; kosong kalau bukan nomor yang masuk akal.
export function waNumber(phone) {
  const first = String(phone ?? '').split(/[\/,;]/)[0]; // kalau diisi dua nomor, pakai yang pertama
  const n = first.replace(/\D/g, '').replace(/^0/, '62').replace(/^620/, '62').replace(/^8/, '628');
  return n.length >= 9 && n.length <= 15 ? n : '';
}

export const waLink = (phone, text) => 'https://wa.me/' + waNumber(phone) + '?text=' + encodeURIComponent(text);

// items: [{ name, unit, qty }]; qty boleh kosong, angka saja otomatis diberi satuan.
// Sapaan memakai kontak person; kalau kosong, nama suppliernya.
export function orderMessage({ store, address, supplier, contact, items }) {
  const line = ({ name, unit, qty }) => {
    const q = String(qty ?? '').trim();
    return '* ' + name + (q ? ' — ' + (/^\d+([.,]\d+)?$/.test(q) ? q + ' ' + unit : q) : '');
  };
  return [
    `Halo ${String(contact ?? '').trim() || String(supplier ?? '').trim() || 'Bapak/Ibu'},`,
    '',
    `Kami dari *${store}*`,
    ...(address ? [`Alamat: ${address}`] : []),
    '',
    'Ingin memesan barang berikut:',
    '',
    ...items.map(line),
    '',
    'Mohon info ketersediaan, harga terbaru, dan perkiraan waktu pengirimannya.',
    '',
    'Terima kasih.'
  ].join('\n');
}
