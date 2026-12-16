import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3000';
const EMAIL = process.env.KASIR_EMAIL || '';
const PASS = process.env.KASIR_PASS || '';
const OUT = '.ui-review/shots';
fs.mkdirSync(OUT, { recursive: true });
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
let failures = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`);
  if (!cond) failures++;
}

async function login(page) {
  await page.locator('#kasir-email').fill(EMAIL);
  await page.locator('#kasir-password').fill(PASS);
  await page.getByRole('button', { name: 'Masuk ke Kasir' }).click();
  await page.locator('.app-shell').waitFor({ state: 'visible', timeout: 15000 });
}

async function cleanup(page) {
  await page.evaluate(async () => {
    const headers = { 'Content-Type': 'application/json' };
    const p = await (await fetch('/api/products')).json();
    if (Array.isArray(p.products)) {
      const beras = p.products.find((x) => x.name === 'Beras Biasa');
      if (beras && (Number(beras.price) !== 12000 || Number(beras.stock) !== 50 || beras.unit !== 'liter')) {
        await fetch(`/api/products/${beras.id}`, { method: 'PUT', headers, body: JSON.stringify({ name: 'Beras Biasa', price: 12000, unit: 'liter', stock: 50 }) });
      }
      for (const x of p.products.filter((x) => x.name === 'Produk Uji Coba')) {
        await fetch(`/api/products/${x.id}`, { method: 'DELETE' });
      }
    }
    const b = await (await fetch('/api/bundles')).json();
    if (Array.isArray(b.bundles)) {
      for (const x of b.bundles.filter((x) => x.name === 'Paket Uji Coba')) {
        await fetch(`/api/bundles/${x.id}`, { method: 'DELETE' });
      }
    }
  });
}

// ---------------- Desktop ----------------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  let dialogs = 0;
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('dialog', async (d) => { dialogs++; await d.dismiss(); });
  let cleaned = false;

  try {
    await page.goto(BASE + '/produk', { waitUntil: 'domcontentloaded' });
    await page.locator('.login-page').waitFor({ timeout: 15000 });
    check('produk tanpa sesi: terkunci di layar login', (await page.locator('.page-manage').count()) === 0);
    await login(page);
    await page.locator('.page-manage').waitFor({ timeout: 15000 });

    check('halaman manajemen tampil', await page.locator('.page-manage').isVisible());
    check('judul topbar Produk & Paket', (await page.locator('.topbar-heading h1').innerText()) === 'Produk & Paket');
    check('nav Produk & Paket aktif', (await page.locator('.side-link.active').innerText()).includes('Produk & Paket'));
    check('2 barang terdaftar', (await page.locator('.page-manage .panel').first().locator('.manage-row').count()) === 2);
    check('paket kosong (awal)', await page.locator('.page-manage .panel').nth(1).locator('.empty-state').isVisible());

    // --- Edit barang: harga & stok ---
    await page.locator('button[aria-label="Edit Beras Biasa"]').click();
    await page.locator('.overlay .box').waitFor({ state: 'visible' });
    check('modal edit barang: judul', (await page.locator('.overlay .box h2').innerText()) === 'Edit Barang');
    check('modal edit barang: nilai awal terisi',
      (await page.locator('#pm-name').inputValue()) === 'Beras Biasa' &&
      (await page.locator('#pm-price').inputValue()) === '12000' &&
      (await page.locator('#pm-unit').inputValue()) === 'liter' &&
      (await page.locator('#pm-stock').inputValue()) === '50');
    await page.locator('#pm-price').fill('12500');
    await page.locator('#pm-stock').fill('55');
    await page.screenshot({ path: `${OUT}/produk-edit-modal.png` });
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
    await page.locator('.overlay').waitFor({ state: 'detached' });
    await page.locator('.manage-row', { hasText: 'Beras Biasa' }).getByText(/12\.500/).waitFor({ timeout: 8000 });
    check('edit barang: harga berubah ke Rp 12.500', (await page.locator('.manage-row', { hasText: 'Beras Biasa' }).innerText()).includes('12.500'));
    check('edit barang: stok berubah ke 55', (await page.locator('.manage-row', { hasText: 'Beras Biasa' }).innerText()).includes('55 liter'));
    const apiAfterEdit = await page.evaluate(async () => (await (await fetch('/api/products')).json()).products.find((x) => x.name === 'Beras Biasa'));
    check('edit barang: tersimpan di server', Number(apiAfterEdit.price) === 12500 && Number(apiAfterEdit.stock) === 55);

    // kembalikan harga & stok asli lewat UI
    await page.locator('button[aria-label="Edit Beras Biasa"]').click();
    await page.locator('.overlay .box').waitFor({ state: 'visible' });
    await page.locator('#pm-price').fill('12000');
    await page.locator('#pm-stock').fill('50');
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
    await page.locator('.overlay').waitFor({ state: 'detached' });
    await page.locator('.manage-row', { hasText: 'Beras Biasa' }).getByText(/12\.000/).waitFor({ timeout: 8000 });
    check('edit barang: data asli kembali', (await page.locator('.manage-row', { hasText: 'Beras Biasa' }).innerText()).includes('50 liter'));

    // --- Tambah lalu hapus barang sementara ---
    await page.getByRole('button', { name: 'Tambah Barang' }).click();
    await page.locator('.overlay .box').waitFor({ state: 'visible' });
    check('modal tambah barang: judul', (await page.locator('.overlay .box h2').innerText()) === 'Tambah Barang');
    await page.locator('#pm-name').fill('Produk Uji Coba');
    await page.locator('#pm-price').fill('5000');
    await page.locator('#pm-unit').fill('pcs');
    await page.locator('#pm-stock').fill('3');
    await page.getByRole('button', { name: '+ Tambah ke Daftar' }).click();
    await page.locator('.overlay').waitFor({ state: 'detached' });
    await page.locator('.manage-row', { hasText: 'Produk Uji Coba' }).waitFor({ timeout: 8000 });
    check('tambah barang dari halaman manajemen', (await page.locator('.page-manage .panel').first().locator('.manage-row').count()) === 3);
    await page.locator('button[aria-label="Hapus Produk Uji Coba"]').click();
    await page.locator('.overlay .btn-danger').waitFor({ state: 'visible' });
    await page.locator('.overlay .btn-danger').click();
    await page.locator('.overlay').waitFor({ state: 'detached' });
    await page.locator('.manage-row', { hasText: 'Produk Uji Coba' }).waitFor({ state: 'detached', timeout: 8000 });
    check('hapus barang dari halaman manajemen', (await page.locator('.page-manage .panel').first().locator('.manage-row').count()) === 2);

    // --- Buat, edit, hapus paket sementara ---
    await page.getByRole('button', { name: 'Buat Paket' }).click();
    await page.locator('.overlay .box.wide').waitFor({ state: 'visible' });
    check('modal buat paket: judul', (await page.locator('.overlay .box h2').innerText()) === 'Buat Paket / Set Barang');
    await page.locator('#b-name').fill('Paket Uji Coba');
    await page.locator('.bundle-row select').first().selectOption({ label: 'Beras Biasa' });
    await page.locator('.bundle-row input[type="number"]').first().fill('1');
    await page.locator('#b-price').fill('15000');
    await page.getByRole('button', { name: 'Simpan Paket' }).click();
    await page.locator('.overlay').waitFor({ state: 'detached' });
    await page.locator('.manage-row', { hasText: 'Paket Uji Coba' }).waitFor({ timeout: 8000 });
    const bundleRowBefore = await page.locator('.manage-row', { hasText: 'Paket Uji Coba' }).innerText();
    check('buat paket: tampil di daftar', bundleRowBefore.includes('15.000') && bundleRowBefore.includes('Isi: 1 liter Beras Biasa'), bundleRowBefore);

    await page.locator('button[aria-label="Edit paket Paket Uji Coba"]').click();
    await page.locator('.overlay .box.wide').waitFor({ state: 'visible' });
    check('modal edit paket: judul', (await page.locator('.overlay .box h2').innerText()) === 'Edit Paket / Set Barang');
    check('modal edit paket: isi terisi awal',
      (await page.locator('#b-name').inputValue()) === 'Paket Uji Coba' &&
      (await page.locator('#b-price').inputValue()) === '15000' &&
      (await page.locator('.bundle-row select').first().inputValue()) !== '');
    await page.locator('#b-price').fill('16000');
    await page.locator('.bundle-row input[type="number"]').first().fill('2');
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
    await page.locator('.overlay').waitFor({ state: 'detached' });
    await page.locator('.manage-row', { hasText: 'Paket Uji Coba' }).getByText(/16\.000/).waitFor({ timeout: 8000 });
    const bundleRowAfter = await page.locator('.manage-row', { hasText: 'Paket Uji Coba' }).innerText();
    check('edit paket: harga & isi berubah', bundleRowAfter.includes('16.000') && bundleRowAfter.includes('Isi: 2 liter Beras Biasa'), bundleRowAfter);
    check('edit paket: stok paket dihitung ulang (25 paket)', bundleRowAfter.includes('25 paket'), bundleRowAfter);
    const apiBundle = await page.evaluate(async () => (await (await fetch('/api/bundles')).json()).bundles.find((x) => x.name === 'Paket Uji Coba'));
    check('edit paket: tersimpan di server', Number(apiBundle.price) === 16000 && apiBundle.items.length === 1 && Number(apiBundle.items[0].qty) === 2);
    await page.screenshot({ path: `${OUT}/produk-desktop.png` });

    await page.locator('button[aria-label="Hapus paket Paket Uji Coba"]').click();
    await page.locator('.overlay .btn-danger').waitFor({ state: 'visible' });
    await page.locator('.overlay .btn-danger').click();
    await page.locator('.overlay').waitFor({ state: 'detached' });
    await page.locator('.manage-row', { hasText: 'Paket Uji Coba' }).waitFor({ state: 'detached', timeout: 8000 });
    check('hapus paket: daftar paket kembali kosong', await page.locator('.page-manage .panel').nth(1).locator('.empty-state').isVisible());

    // --- Modal Info Toko dari halaman ini ---
    await page.locator('.side-nav').getByRole('button', { name: 'Info Toko' }).click();
    await page.locator('.overlay .box').waitFor({ state: 'visible' });
    check('info toko bisa dibuka dari halaman produk', (await page.locator('#s-name').inputValue()) === 'MULIA STORE');
    await page.keyboard.press('Escape');
    await page.locator('.overlay').waitFor({ state: 'detached' });

    await cleanup(page);
    cleaned = true;

    check('tidak ada error JavaScript halaman', pageErrors.length === 0, pageErrors.join(' | '));
    check('tidak ada dialog bawaan', dialogs === 0, `dialogs=${dialogs}`);

    await page.locator('.side-logout').click();
    await page.locator('.login-page').waitFor({ timeout: 15000 });
    check('logout dari halaman produk', (await page.locator('.app-shell').count()) === 0);
  } catch (e) {
    if (!cleaned) { try { await cleanup(page); } catch {} }
    await ctx.close();
    throw e;
  }
  await ctx.close();
}

// ---------------- Mobile ----------------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await page.goto(BASE + '/produk', { waitUntil: 'domcontentloaded' });
  await page.locator('.login-page').waitFor({ timeout: 15000 });
  await login(page);
  await page.locator('.manage-row').first().waitFor({ timeout: 15000 });
  check('mobile: halaman produk tampil', await page.locator('.page-manage').isVisible());
  check('mobile produk: tanpa overflow horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  check('mobile produk: tombol tambah & buat paket ada',
    (await page.locator('.manage-actions .btn').count()) === 2);
  await page.screenshot({ path: `${OUT}/produk-mobile.png` });

  await page.locator('button[aria-label="Edit Beras Biasa"]').click();
  await page.locator('.overlay .box').waitFor({ state: 'visible' });
  check('mobile: modal edit muat di layar', await page.evaluate(() => {
    const b = document.querySelector('.overlay .box').getBoundingClientRect();
    return b.left >= 0 && b.right <= window.innerWidth + 1 && b.top >= 0;
  }));
  await page.screenshot({ path: `${OUT}/produk-edit-mobile.png` });
  await page.keyboard.press('Escape');
  await page.locator('.overlay').waitFor({ state: 'detached' });

  await page.locator('.topbar-actions .topbar-icon.danger').click();
  await page.locator('.login-page').waitFor({ timeout: 15000 });
  check('mobile produk: logout lewat topbar', (await page.locator('.app-shell').count()) === 0);
  check('mobile produk: tanpa error JavaScript', pageErrors.length === 0, pageErrors.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(failures ? `\n${failures} CHECK GAGAL` : '\nSEMUA CHECK LULUS');
process.exit(failures ? 1 : 0);
