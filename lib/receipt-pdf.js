// Struk berukuran kertas thermal: susunan baris teks dan PDF sederhana, tanpa dependensi.
// Baris yang sama dipakai untuk "Cetak", "Simpan PDF", dan "Bagikan".
import { rp, fmtDateTime } from '../app/format.js';

// Lebar kertas, tepi kiri/kanan (mm), dan jumlah huruf per baris.
export const PAPERS = {
  58: { width: 58, margin: 5, cols: 32 },
  80: { width: 80, margin: 4, cols: 42 },
};
const BIG = 1.2; // perkiraan perbesaran nama toko dan TOTAL
const bigColumns = (cols) => Math.floor(cols / BIG);
const TOP = 3;
const BOTTOM = 5;

export const fmtQty = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 3 });
const num = (n) => Math.round(n).toLocaleString('id-ID');

// Karakter di luar Latin-1 yang dikenal font PDF standar (WinAnsi).
const WIN = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };

function clean(value) {
  let out = '';
  for (const ch of String(value ?? '').normalize('NFC')) {
    const c = ch.codePointAt(0);
    if (/\s/.test(ch)) out += ' ';
    else if ((c >= 0x21 && c <= 0x7e) || (c >= 0xa1 && c <= 0xff) || WIN[ch]) out += ch;
    else if (/[\p{M}\p{C}\p{Sk}]/u.test(ch)) continue;
    else out += '?';
  }
  return out;
}

function wrap(text, width) {
  const lines = [];
  let line = '';
  for (let word of clean(text).split(' ').filter(Boolean)) {
    if (line && line.length + 1 + word.length > width) { lines.push(line); line = ''; }
    while (word.length > width) { lines.push(word.slice(0, width)); word = word.slice(width); }
    line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

// Kiri dan kanan dalam satu baris; kalau tidak muat, kanan turun ke baris sendiri.
function pair(left, right, width) {
  const l = String(left);
  const r = clean(right);
  if (clean(l).length + 1 + r.length <= width) return [clean(l) + ' '.repeat(width - clean(l).length - r.length) + r];
  return [...wrap(l, width), r.padStart(width).slice(-width)];
}

// -> [{ text, bold, big }]
export function receiptLines({ store, sale, paid }, paperMm) {
  const { cols } = PAPERS[paperMm];
  const bigCols = bigColumns(cols);
  const out = [];
  const add = (text, opt = {}) => out.push({ text, bold: !!opt.bold, big: !!opt.big });
  const center = (text, opt = {}) => {
    const width = opt.big ? bigCols : cols;
    for (const part of String(text || '').split('\n')) {
      for (const l of wrap(part, width)) add(' '.repeat(Math.floor((width - l.length) / 2)) + l, opt);
    }
  };
  const row = (left, right, opt = {}) => pair(left, right, opt.big ? bigCols : cols).forEach((l) => add(l, opt));
  const sep = () => add('-'.repeat(cols));

  center(store.name, { bold: true, big: true });
  center(store.description);
  center(store.address);
  if (store.phone) center(`Kontak: ${store.phone}`);
  sep();
  row(`No. ${sale.id}`, fmtDateTime(sale.at));
  if (sale.cashier_name) row(`Kasir: ${sale.cashier_name}`, sale.payment || '');
  sep();
  for (const item of sale.items) {
    wrap(item.name, cols).forEach((l) => add(l));
    row(`  ${fmtQty(item.qty)} ${item.unit} x ${num(item.price)}`, num(item.price * item.qty));
    for (const c of item.contents || []) {
      wrap(`${fmtQty(c.qty * item.qty)} ${c.unit} ${c.name}`, cols - 4).forEach((l, i) => add((i ? '    ' : '  - ') + l));
    }
  }
  sep();
  row('Jumlah', `${sale.items.length} jenis barang`);
  row('TOTAL', rp(sale.total), { bold: true, big: true });
  if (paid !== null && paid !== undefined) {
    row('Diterima', rp(paid));
    row('Kembalian', rp(paid - sale.total));
  }
  add('');
  center('Terima kasih sudah berbelanja!');
  return out;
}

// Ukuran huruf dan tinggi kertas dalam mm. Tinggi mengikuti panjang daftar belanja.
export function receiptMetrics(lines, paperMm) {
  const { width, margin, cols } = PAPERS[paperMm];
  const font = (width - 2 * margin) / (cols * 0.6); // huruf Courier selebar 0,6 kali ukurannya
  const leading = font * 1.3;
  const big = cols / bigColumns(cols); // pas, supaya angka TOTAL rata kanan dengan baris lain
  const body = lines.reduce((sum, l) => sum + leading * (l.big ? big : 1), 0);
  // Tidak boleh lebih pendek dari lebarnya, supaya dialog cetak tidak menganggapnya melintang.
  const height = Math.ceil(Math.max(TOP + body + BOTTOM, width + 2));
  return { width, height, margin, top: TOP, font, leading, big };
}

const PT = 72 / 25.4;
const MAX_PT = 14400; // batas tinggi halaman PDF (sekitar 5 meter)
const f = (n) => Number(n.toFixed(2));
const pdfText = (s) => Array.from(s, (ch) => String.fromCharCode(WIN[ch] || ch.charCodeAt(0))).join('').replace(/[\\()]/g, '\\$&');

export function receiptPdf(data, paperMm) {
  const lines = receiptLines(data, paperMm);
  const m = receiptMetrics(lines, paperMm);
  const width = m.width * PT;
  const top = m.top * PT;
  const bottom = BOTTOM * PT;
  const height = Math.min(m.height * PT, MAX_PT);

  // Satu halaman panjang seperti gulungan kertas; dipecah hanya kalau melewati batas PDF.
  const pages = [];
  let ops = [];
  let used = top;
  for (const line of lines) {
    const size = m.font * PT * (line.big ? m.big : 1);
    const step = m.leading * PT * (line.big ? m.big : 1);
    if (used + step + bottom > height && ops.length) { pages.push(ops); ops = []; used = top; }
    if (line.text) ops.push(`BT /F${line.bold ? 2 : 1} ${f(size)} Tf ${f(m.margin * PT)} ${f(height - used - size * 0.9)} Td (${pdfText(line.text)}) Tj ET`);
    used += step;
  }
  pages.push(ops);

  const font = (name) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    font('Courier'),
    font('Courier-Bold'),
  ];
  pages.forEach((page, i) => {
    const stream = page.join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(width)} ${f(height)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  let pdf = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets = objects.map((obj, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  // Semua karakter di atas bernilai 0-255, jadi satu karakter = satu byte.
  return Uint8Array.from(pdf, (ch) => ch.charCodeAt(0));
}
