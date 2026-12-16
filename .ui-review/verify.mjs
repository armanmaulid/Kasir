import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3000';
const PIN = process.env.KASIR_PIN || '';
const OUT = '.ui-review/shots';
fs.mkdirSync(OUT, { recursive: true });
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
let failures = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`);
  if (!cond) failures++;
}

// ---------- 1. Locked state, no PIN ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  let dialogs = 0;
  page.on('dialog', async (d) => { dialogs++; await d.dismiss(); });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  let apiCalls = 0;
  page.on('request', (r) => { if (r.url().includes('/api/')) apiCalls++; });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  check('tanpa PIN: layar gate tampil', await page.locator('.gate').isVisible());
  check('tanpa PIN: tidak ada form/daftar barang di DOM', (await page.locator('main').count()) === 0);
  check('tanpa PIN: tidak ada window.prompt', dialogs === 0, `dialogs=${dialogs}`);
  await page.screenshot({ path: `${OUT}/after-lock-desktop.png`, fullPage: true });
  const callsBefore = apiCalls;
  await page.waitForTimeout(5500);
  check('tanpa PIN: tidak retry tiap 5 detik', apiCalls === callsBefore, `before=${callsBefore}, after=${apiCalls}`);

  // wrong PIN
  await page.locator('#kasir-pin').fill('000000');
  await page.getByRole('button', { name: 'Buka Kasir' }).click();
  await page.waitForTimeout(600);
  check('PIN salah: pesan error inline', (await page.locator('#kasir-pin-err').innerText()).includes('PIN salah'));
  check('PIN salah: tetap di gate', await page.locator('.gate').isVisible());
  await page.screenshot({ path: `${OUT}/after-lock-wrong.png`, fullPage: true });

  // correct PIN
  await page.locator('#kasir-pin').fill(PIN);
  await page.getByRole('button', { name: 'Buka Kasir' }).click();
  await page.waitForSelector('main', { timeout: 8000 });
  await page.waitForTimeout(600);
  check('PIN benar: masuk ke UI kasir', await page.locator('main').isVisible());
  check('PIN benar: data barang tampil', (await page.locator('.product').count()) >= 2);
  check('PIN benar: tidak ada errbar', (await page.locator('.errbar').count()) === 0);
  check('PIN benar: tidak ada pageerror', pageErrors.length === 0, pageErrors.join(' | '));
  await page.screenshot({ path: `${OUT}/after-home-desktop.png`, fullPage: true });

  // product card layout
  const card = await page.evaluate(() => {
    const p = document.querySelector('.product');
    const btns = [...p.querySelectorAll('.actions button')];
    const r = p.getBoundingClientRect();
    return {
      actionTops: btns.map((b) => Math.round(b.getBoundingClientRect().top)),
      actionCount: btns.length,
      deleteLabel: btns[btns.length - 1]?.getAttribute('aria-label'),
      cardH: Math.round(r.height),
      hasStockBtn: !!p.querySelector('.stockrow .linkmini')
    };
  });
  check('kartu barang: aksi dalam satu baris', new Set(card.actionTops).size === 1 && card.actionCount === 2, JSON.stringify(card));
  check('kartu barang: tombol hapus punya aria-label', !!card.deleteLabel, card.deleteLabel);
  check('kartu barang: + Stok di baris stok', card.hasStockBtn);

  // Add product modal
  await page.getByRole('button', { name: '+ Tambah Barang' }).click();
  await page.waitForTimeout(300);
  check('modal Tambah Barang terbuka', await page.locator('#np-name').isVisible());
  await page.screenshot({ path: `${OUT}/after-add-product-modal.png`, fullPage: true });
  await page.getByRole('button', { name: 'Batal' }).click();
  await page.waitForTimeout(200);
  check('modal Tambah Barang tertutup', (await page.locator('#np-name').count()) === 0);

  // empty cart: payment panel hidden
  check('keranjang kosong: panel bayar disembunyikan', (await page.locator('.totalbox').count()) === 0);

  // add to cart
  await page.locator('.product .actions button').first().click();
  await page.waitForTimeout(400);
  check('cart: total bayar tampil setelah tambah', await page.locator('.totalbox').isVisible());
  await page.getByRole('button', { name: 'Uang Pas' }).click();
  await page.waitForTimeout(200);
  const paidVal = await page.locator('#paid').inputValue();
  check('input uang: format ribuan (Uang Pas)', /^\d{1,3}(\.\d{3})+$/.test(paidVal), `value="${paidVal}"`);
  await page.locator('#paid').fill('');
  await page.locator('#paid').type('20000');
  await page.waitForTimeout(200);
  check('input uang: ketik manual terformat', (await page.locator('#paid').inputValue()) === '20.000', await page.locator('#paid').inputValue());
  await page.screenshot({ path: `${OUT}/after-home-cart-desktop.png`, fullPage: true });
  check('desktop: mobilebar tidak tampil', !(await page.locator('.mobilebar').isVisible()));
  await ctx.close();
}

// ---------- 2. Mobile ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((pin) => localStorage.setItem('kasir_pin', pin), PIN);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  check('mobile: UI tampil dengan PIN', await page.locator('main').isVisible());
  check('mobile: mobilebar tersembunyi saat cart kosong', !(await page.locator('.mobilebar').isVisible()));
  await page.screenshot({ path: `${OUT}/after-home-mobile-empty.png`, fullPage: true });
  await page.locator('.product .actions button').first().click();
  await page.waitForTimeout(400);
  check('mobile: mobilebar muncul setelah tambah', await page.locator('.mobilebar').isVisible());
  const barText = (await page.locator('.mobilebar').innerText()).replace(/\s+/g, ' ');
  check('mobile: mobilebar berisi item & total', /item/.test(barText) && /Rp/.test(barText), barText);
  await page.screenshot({ path: `${OUT}/after-home-mobile-cart.png`, fullPage: true });
  await page.locator('.mobilebar button').click();
  await page.waitForTimeout(900);
  const y = await page.evaluate(() => window.scrollY);
  check('mobile: Lihat Keranjang scroll ke keranjang', y > 300, `scrollY=${y}`);
  await page.screenshot({ path: `${OUT}/after-home-mobile-cart-scrolled.png` });
  check('mobile: tidak ada overflow horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  check('mobile: tidak ada pageerror', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

// ---------- 3. Riwayat gate ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/riwayat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  check('riwayat tanpa PIN: gate tampil', await page.locator('.gate').isVisible());
  await page.locator('#kasir-pin').fill(PIN);
  await page.getByRole('button', { name: 'Buka Kasir' }).click();
  await page.waitForSelector('main', { timeout: 8000 });
  await page.waitForTimeout(900);
  check('riwayat PIN benar: data laporan tampil', (await page.locator('.period-head').count()) >= 1);
  await page.screenshot({ path: `${OUT}/after-riwayat-desktop.png`, fullPage: true });
  await ctx.close();
}

await browser.close();
console.log(`\nTOTAL FAILURES: ${failures}`);
process.exit(failures ? 1 : 0);
