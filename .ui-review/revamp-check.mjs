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

async function loginUI(page, email, pass) {
  await page.locator('#kasir-email').fill(email);
  await page.locator('#kasir-password').fill(pass);
  await page.getByRole('button', { name: 'Masuk ke Kasir' }).click();
  await page.locator('.app-shell').waitFor({ state: 'visible', timeout: 15000 });
  await page.locator('.product-card').first().waitFor({ state: 'visible', timeout: 15000 });
}

// ---------------- Desktop ----------------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  let dialogs = 0;
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('dialog', async (d) => { dialogs++; await d.dismiss(); });

  // 1. Tanpa sesi -> layar login
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('.login-page').waitFor({ timeout: 15000 });
  check('tanpa sesi: layar login tampil', await page.locator('.login-page').isVisible());
  check('tanpa sesi: tidak ada shell/data toko', (await page.locator('.app-shell').count()) === 0);
  const apiStatus = await page.evaluate(async () => (await fetch('/api/products')).status);
  check('tanpa sesi: /api/products 401', apiStatus === 401, `status=${apiStatus}`);
  await page.screenshot({ path: `${OUT}/login-desktop.png` });

  // 2. Login salah
  await page.locator('#kasir-email').fill(EMAIL);
  await page.locator('#kasir-password').fill('salah-total');
  await page.getByRole('button', { name: 'Masuk ke Kasir' }).click();
  await page.locator('#kasir-login-err').waitFor({ timeout: 8000 });
  const errText = await page.locator('#kasir-login-err').innerText();
  check('password salah: pesan inline', errText.includes('Email atau password salah'), errText);
  check('password salah: tetap di layar login', (await page.locator('.app-shell').count()) === 0);

  // 3. Login benar
  await page.locator('#kasir-password').fill(PASS);
  await page.getByRole('button', { name: 'Masuk ke Kasir' }).click();
  await page.locator('.app-shell').waitFor({ state: 'visible', timeout: 15000 });
  await page.locator('.product-card').first().waitFor({ state: 'visible', timeout: 15000 });
  check('login benar: sidebar tampil', await page.locator('.sidebar').isVisible());
  check('login benar: katalog 2 produk', (await page.locator('.product-card:not(.bundle-card)').count()) === 2);
  check('login benar: judul halaman Kasir', (await page.locator('.topbar-heading h1').innerText()) === 'Kasir');
  check('sesi: cookie HttpOnly tidak bisa dibaca JS', (await page.evaluate(() => document.cookie)).indexOf('kasir_session') === -1);

  // 4. Keranjang, uang diterima, kembalian
  const beras = page.locator('.product-card', { hasText: 'Beras Biasa' }).first();
  await beras.locator('.add-btn').click();
  await page.locator('.cart-item').first().waitFor({ state: 'visible' });
  check('tambah ke keranjang: item muncul', (await page.locator('.cart-item').count()) === 1);
  check('tambah ke keranjang: total Rp 12.000', (await page.locator('.totalbox .amount').innerText()).includes('12.000'));
  await page.locator('#paid').fill('20000');
  check('kembalian: Rp 8.000', (await page.locator('.changebox.ok .amount').innerText()).includes('8.000'), await page.locator('.changebox').innerText());
  await page.getByRole('button', { name: 'Uang Pas' }).click();
  check('uang pas: kembalian Rp 0', (await page.locator('.changebox.ok .amount').innerText()).includes('0'));
  check('mobilebar tersembunyi di desktop', !(await page.locator('.mobilebar').isVisible().catch(() => false)));
  await page.screenshot({ path: `${OUT}/kasir-desktop.png` });

  // kosongkan keranjang via confirm dialog
  await page.locator('.order-panel .btn-text.danger').click();
  await page.locator('.overlay .box').waitFor({ state: 'visible' });
  check('confirm dialog: muncul', await page.locator('.overlay .box').isVisible());
  await page.locator('.overlay .btn-danger').click();
  await page.locator('.overlay').waitFor({ state: 'detached' });
  check('keranjang kosong setelah dikosongkan', await page.locator('.cart-empty').isVisible());

  // 5. Modal-modal
  await page.getByRole('button', { name: 'Tambah Barang' }).click();
  await page.locator('.overlay .box').waitFor({ state: 'visible' });
  check('modal tambah barang: field ada', (await page.locator('#np-name').count()) === 1 && (await page.locator('#np-price').count()) === 1);
  await page.keyboard.press('Escape');
  await page.locator('.overlay').waitFor({ state: 'detached' });

  await page.getByRole('button', { name: 'Buat Paket' }).click();
  await page.locator('.overlay .box.wide').waitFor({ state: 'visible' });
  check('modal buat paket: muncul', (await page.locator('#b-name').count()) === 1);
  await page.keyboard.press('Escape');
  await page.locator('.overlay').waitFor({ state: 'detached' });

  await page.locator('.side-nav').getByRole('button', { name: 'Info Toko' }).click();
  await page.locator('.overlay .box').waitFor({ state: 'visible' });
  check('modal info toko: nama toko terisi', (await page.locator('#s-name').inputValue()) === 'MULIA STORE');
  await page.keyboard.press('Escape');
  await page.locator('.overlay').waitFor({ state: 'detached' });

  await page.getByRole('button', { name: 'Tambah stok Beras Biasa' }).click();
  await page.locator('.overlay .box').waitFor({ state: 'visible' });
  check('modal tambah stok: muncul', (await page.locator('#restock-qty').count()) === 1);
  await page.keyboard.press('Escape');
  await page.locator('.overlay').waitFor({ state: 'detached' });

  // 6. Pencarian
  await page.locator('.search-box input').fill('premium');
  await page.waitForTimeout(200);
  check('cari "premium": 1 produk', (await page.locator('.product-card:not(.bundle-card)').count()) === 1);
  await page.locator('.search-clear').click();
  await page.waitForTimeout(200);
  check('hapus pencarian: 2 produk', (await page.locator('.product-card:not(.bundle-card)').count()) === 2);

  // 7. Riwayat
  await page.locator('.side-nav').getByRole('link', { name: 'Riwayat & Rekap' }).click();
  await page.locator('.page-history').waitFor({ state: 'visible', timeout: 15000 });
  await page.locator('.period-head').first().waitFor({ timeout: 15000 });
  check('riwayat: 4 tab periode', (await page.locator('.seg-btn').count()) === 4);
  check('riwayat: 3 kartu ringkasan', (await page.locator('.stat').count()) === 3);
  check('riwayat: ada baris periode (transaksi hari ini)', (await page.locator('.period').count()) >= 1);
  await page.screenshot({ path: `${OUT}/riwayat-desktop.png` });

  await page.locator('.period-head').first().click();
  await page.locator('.tx').first().waitFor({ timeout: 10000 });
  check('riwayat: transaksi periode bisa dibuka', (await page.locator('.tx').count()) >= 1);
  await page.locator('.tx-head').first().click();
  await page.locator('.tx-body').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Lihat struk' }).first().click();
  await page.locator('.receipt-print').waitFor({ state: 'visible' });
  const receiptText = await page.locator('.receipt-print').innerText();
  check('struk: nama toko & TOTAL tampil', receiptText.includes('MULIA STORE') && receiptText.includes('TOTAL'));
  await page.screenshot({ path: `${OUT}/receipt-desktop.png` });
  await page.getByRole('button', { name: 'Selesai' }).click();
  await page.locator('.overlay').waitFor({ state: 'detached' });

  await page.locator('.seg-btn', { hasText: 'Mingguan' }).click();
  await page.waitForTimeout(600);
  check('riwayat: pindah tab Mingguan aktif', (await page.locator('.seg-btn.active').innerText()) === 'Mingguan');
  check('riwayat: hint mingguan tampil', (await page.locator('.history-hint').innerText()).includes('26 minggu'));

  // 8. Logout dari riwayat
  await page.locator('.side-logout').click();
  await page.locator('.login-page').waitFor({ timeout: 15000 });
  const afterLogout = await page.evaluate(async () => (await fetch('/api/products')).status);
  check('logout: kembali ke login & API 401', (afterLogout === 401), `status=${afterLogout}`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.login-page').waitFor({ timeout: 15000 });
  check('reload setelah logout: tetap terkunci', (await page.locator('.app-shell').count()) === 0);
  check('tidak ada window.alert/prompt/confirm', dialogs === 0, `dialogs=${dialogs}`);
  check('tidak ada error JavaScript halaman', pageErrors.length === 0, pageErrors.join(' | '));
  await ctx.close();
}

// ---------------- Mobile ----------------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const pageErrors = [];
  let dialogs = 0;
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('dialog', async (d) => { dialogs++; await d.dismiss(); });

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('.login-page').waitFor({ timeout: 15000 });
  await page.screenshot({ path: `${OUT}/login-mobile.png` });

  await loginUI(page, EMAIL, PASS);
  check('mobile: sidebar disembunyikan', !(await page.locator('.sidebar').isVisible().catch(() => false)));
  check('mobile: brand topbar tampil', await page.locator('.topbar-mobile-brand').isVisible());
  await page.locator('.product-card').first().locator('.add-btn').click();
  await page.locator('.mobilebar').waitFor({ state: 'visible' });
  check('mobile: sticky bar keranjang tampil', await page.locator('.mobilebar').isVisible());
  check('mobile: tidak ada overflow horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: `${OUT}/kasir-mobile.png` });

  await page.goto(BASE + '/riwayat', { waitUntil: 'domcontentloaded' });
  await page.locator('.period-head').first().waitFor({ timeout: 15000 });
  check('mobile riwayat: 4 tab periode', (await page.locator('.seg-btn').count()) === 4);
  check('mobile riwayat: tanpa overflow horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.locator('.period-head').first().click();
  await page.locator('.tx').first().waitFor({ timeout: 10000 });
  await page.locator('.tx-head').first().click();
  await page.locator('.tx-body').waitFor({ state: 'visible' });
  await page.screenshot({ path: `${OUT}/riwayat-mobile.png` });
  await page.getByRole('button', { name: 'Lihat struk' }).first().click();
  await page.locator('.receipt-print').waitFor({ state: 'visible' });
  await page.screenshot({ path: `${OUT}/receipt-mobile.png` });
  await page.getByRole('button', { name: 'Selesai' }).click();
  await page.locator('.overlay').waitFor({ state: 'detached' });

  await page.locator('.topbar-actions .topbar-icon.danger').click();
  await page.locator('.login-page').waitFor({ timeout: 15000 });
  check('mobile: logout lewat topbar', (await page.locator('.app-shell').count()) === 0);
  check('mobile: tidak ada error JavaScript', pageErrors.length === 0, pageErrors.join(' | '));
  check('mobile: tidak ada dialog bawaan', dialogs === 0, `dialogs=${dialogs}`);
  await ctx.close();
}

await browser.close();
console.log(failures ? `\n${failures} CHECK GAGAL` : '\nSEMUA CHECK LULUS');
process.exit(failures ? 1 : 0);
