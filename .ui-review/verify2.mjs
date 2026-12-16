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

// ---------- Desktop: modals, dialogs, toast ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((pin) => localStorage.setItem('kasir_pin', pin), PIN);
  const page = await ctx.newPage();
  const nativeDialogs = [];
  const pageErrors = [];
  page.on('dialog', async (d) => { nativeDialogs.push(`${d.type()}: ${d.message()}`); await d.dismiss(); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);

  // Settings modal: role, focus, Escape
  await page.getByRole('button', { name: 'Info Toko' }).click();
  await page.waitForTimeout(300);
  const dialog = page.getByRole('dialog');
  check('settings: role=dialog + aria-modal', await dialog.count() === 1 && (await dialog.getAttribute('aria-modal')) === 'true');
  check('settings: fokus awal masuk ke input', await page.evaluate(() => document.activeElement?.id === 's-name'), await page.evaluate(() => document.activeElement?.id));
  await page.screenshot({ path: `${OUT}/after2-settings-modal.png`, fullPage: true });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('settings: Escape menutup modal', (await page.getByRole('dialog').count()) === 0);

  // overlay click close
  await page.getByRole('button', { name: 'Info Toko' }).click();
  await page.waitForTimeout(250);
  await page.mouse.click(20, 450);
  await page.waitForTimeout(250);
  check('settings: klik overlay menutup modal', (await page.getByRole('dialog').count()) === 0);

  // Bundle modal: select label
  await page.getByRole('button', { name: '+ Buat Paket' }).click();
  await page.waitForTimeout(300);
  check('bundle: select punya aria-label', (await page.getByRole('dialog').locator('select[aria-label="Barang"]').count()) === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // Add modal: Escape + focus trap basic
  await page.getByRole('button', { name: '+ Tambah Barang' }).click();
  await page.waitForTimeout(300);
  check('tambah barang: modal role=dialog', await page.getByRole('dialog', { name: 'Tambah Barang' }).isVisible());
  check('tambah barang: fokus awal di nama barang', await page.evaluate(() => document.activeElement?.id === 'np-name'));
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
  const inside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  check('tambah barang: focus trap tetap di dalam modal', inside);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('tambah barang: Escape menutup modal', (await page.getByRole('dialog').count()) === 0);

  // Restock modal (no save)
  await page.getByRole('button', { name: 'Tambah stok Beras Biasa' }).click();
  await page.waitForTimeout(300);
  check('restock: modal custom (bukan prompt)', await page.getByRole('dialog', { name: 'Tambah stok Beras Biasa' }).isVisible());
  check('restock: fokus di input jumlah', await page.evaluate(() => document.activeElement?.id === 'restock-qty'));
  await page.screenshot({ path: `${OUT}/after2-restock-modal.png`, fullPage: true });
  await page.getByRole('button', { name: 'Batal' }).click();
  await page.waitForTimeout(250);
  check('restock: Batal menutup tanpa menyimpan', (await page.getByRole('dialog').count()) === 0);

  // Confirm delete (cancel only, no DB change)
  await page.getByRole('button', { name: 'Hapus Beras Biasa' }).click();
  await page.waitForTimeout(300);
  check('hapus barang: dialog konfirmasi custom', await page.getByRole('dialog', { name: 'Hapus Barang' }).isVisible());
  await page.screenshot({ path: `${OUT}/after2-confirm-delete.png`, fullPage: true });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('hapus barang: Escape membatalkan', (await page.getByRole('dialog').count()) === 0 && (await page.locator('.product').count()) >= 2);

  // Cart: toast insufficient money + clear confirm
  await page.locator('.product .actions button').first().click();
  await page.waitForTimeout(300);
  await page.locator('#paid').fill('1000');
  await page.getByRole('button', { name: 'Checkout' }).click();
  await page.waitForTimeout(300);
  check('checkout kurang bayar: toast muncul', (await page.locator('.toast.error').innerText()).includes('kurang dari total'));
  check('checkout kurang bayar: tidak ada dialog native', nativeDialogs.length === 0, nativeDialogs.join(' | '));
  await page.screenshot({ path: `${OUT}/after2-toast.png`, fullPage: true });

  await page.getByRole('button', { name: 'Kosongkan' }).click();
  await page.waitForTimeout(300);
  check('kosongkan: dialog konfirmasi custom', await page.getByRole('dialog', { name: 'Kosongkan Keranjang' }).isVisible());
  await page.getByRole('dialog').getByRole('button', { name: 'Kosongkan' }).click();
  await page.waitForTimeout(400);
  check('kosongkan: keranjang jadi kosong', (await page.locator('.cart-item').count()) === 0 && (await page.locator('.totalbox').count()) === 0);

  // Overlay click on Cart confirm without action
  check('tidak ada dialog native sepanjang alur', nativeDialogs.length === 0, nativeDialogs.join(' | '));
  check('tidak ada pageerror', pageErrors.length === 0, pageErrors.join(' | '));
  await ctx.close();
}

// ---------- Riwayat desktop/struck modal + mobile layout ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((pin) => localStorage.setItem('kasir_pin', pin), PIN);
  const page = await ctx.newPage();
  await page.goto(BASE + '/riwayat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  check('riwayat: copy baru', (await page.locator('.hint').first().innerText()).startsWith('Menampilkan data 31 hari terakhir yang memiliki transaksi.'));
  await page.locator('.period-head').first().click();
  await page.waitForTimeout(700);
  await page.locator('.tx-head').first().click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Lihat struk' }).click();
  await page.waitForTimeout(300);
  check('struk: role=dialog', await page.getByRole('dialog', { name: 'Struk pembayaran' }).isVisible());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check('struk: Escape menutup', (await page.getByRole('dialog').count()) === 0);
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((pin) => localStorage.setItem('kasir_pin', pin), PIN);
  const page = await ctx.newPage();
  await page.goto(BASE + '/riwayat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  const layout = await page.evaluate(() => {
    const tabs = [...document.querySelectorAll('.tab')].map((t) => { const r = t.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width) }; });
    const stats = [...document.querySelectorAll('.stat')].map((t) => { const r = t.getBoundingClientRect(); return { top: Math.round(r.top), w: Math.round(r.width) }; });
    return { tabs, stats, overflowX: document.documentElement.scrollWidth > window.innerWidth };
  });
  const tabRows = new Set(layout.tabs.map((t) => t.top));
  const tabPairs = [layout.tabs[0].left === layout.tabs[2].left, layout.tabs[1].left === layout.tabs[3].left, layout.tabs[0].top === layout.tabs[1].top, layout.tabs[2].top === layout.tabs[3].top];
  check('riwayat mobile: tab grid 2×2', tabRows.size === 2 && tabPairs.every(Boolean), JSON.stringify(layout.tabs));
  const statTops = new Set(layout.stats.map((s) => s.top));
  const sameW = new Set(layout.stats.map((s) => s.w)).size === 1;
  check('riwayat mobile: statistik 1 kolom penuh', statTops.size === 3 && sameW, JSON.stringify(layout.stats));
  check('riwayat mobile: tanpa overflow horizontal', !layout.overflowX);
  await page.screenshot({ path: `${OUT}/after2-riwayat-mobile.png`, fullPage: true });
  await ctx.close();
}

await browser.close();
console.log(`\nTOTAL FAILURES: ${failures}`);
process.exit(failures ? 1 : 0);
