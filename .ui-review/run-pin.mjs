import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3000';
const OUT = '.ui-review/shots';
fs.mkdirSync(OUT, { recursive: true });

const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});

async function newPage(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await ctx.addInitScript((pin) => localStorage.setItem('kasir_pin', pin), process.env.KASIR_PIN || '');
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => logs.push(`[reqfailed] ${r.url()} ${r.failure()?.errorText}`));
  page.on('dialog', async (d) => { logs.push(`[dialog:${d.type()}] ${d.message()}`); await d.dismiss(); });
  return { ctx, page, logs };
}

async function layoutProbe(page, tag) {
  const data = await page.evaluate(() => {
    const overflowX = document.documentElement.scrollWidth > window.innerWidth;
    const smallTargets = [...document.querySelectorAll('button, a, input, select')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.height < 36 || r.width < 36) && !el.closest('.tx-head') && !el.closest('.period-head');
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ').join('.') : ''} "${(el.textContent || el.getAttribute('placeholder') || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`;
      });
    const productButtonsWrapped = [...document.querySelectorAll('.product')].slice(0, 5).map((card) => {
      const btns = [...card.querySelectorAll('.row button')].map((b) => Math.round(b.getBoundingClientRect().top));
      return { name: card.querySelector('.name')?.textContent.trim().slice(0, 30), rows: new Set(btns).size, cardH: Math.round(card.getBoundingClientRect().height) };
    });
    return { overflowX, scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, smallTargets, productButtonsWrapped };
  });
  console.log(`\n== ${tag} ==\n` + JSON.stringify(data, null, 2));
}

// ---------- DESKTOP HOME ----------
const d = await newPage({ width: 1440, height: 900 });
await d.page.goto(BASE + '/', { waitUntil: 'networkidle' });
await d.page.waitForTimeout(800);
console.log('HOME TEXT (first 2500):\n' + (await d.page.locator('body').innerText()).slice(0, 2500));
await d.page.screenshot({ path: `${OUT}/pin-home-desktop.png`, fullPage: true });
await layoutProbe(d.page, 'pin-home-desktop');

// add product(s) + bundle to cart
const addBtns = d.page.getByRole('button', { name: 'Tambah', exact: true });
console.log('ADD BUTTONS:', await addBtns.count());
const n = await addBtns.count();
for (let i = 0; i < Math.min(n, 3); i++) { await addBtns.nth(i).click(); await d.page.waitForTimeout(150); }
await d.page.waitForTimeout(300);
await d.page.screenshot({ path: `${OUT}/pin-home-cart-desktop.png`, fullPage: true });
if (await d.page.getByRole('button', { name: 'Uang Pas' }).count()) {
  await d.page.getByRole('button', { name: 'Uang Pas' }).click();
  await d.page.waitForTimeout(200);
  await d.page.screenshot({ path: `${OUT}/pin-home-paid-desktop.png`, fullPage: true });
}
await layoutProbe(d.page, 'pin-home-cart-desktop');

// bundle modal with products
await d.page.getByRole('button', { name: /Buat Paket/ }).click();
await d.page.waitForTimeout(300);
await d.page.screenshot({ path: `${OUT}/pin-bundle-modal-desktop.png`, fullPage: true });
await d.page.getByRole('button', { name: 'Batal' }).click();
await d.page.waitForTimeout(200);

// settings modal
await d.page.getByRole('button', { name: 'Info Toko' }).click();
await d.page.waitForTimeout(300);
await d.page.screenshot({ path: `${OUT}/pin-settings-modal-desktop.png`, fullPage: true });
await d.page.getByRole('button', { name: 'Batal' }).click();
console.log('DESKTOP LOGS:', JSON.stringify(d.logs, null, 2));
await d.ctx.close();

// ---------- MOBILE HOME ----------
const m = await newPage({ width: 390, height: 844 });
await m.page.goto(BASE + '/', { waitUntil: 'networkidle' });
await m.page.waitForTimeout(800);
await m.page.screenshot({ path: `${OUT}/pin-home-mobile.png`, fullPage: true });
const mAdds = m.page.getByRole('button', { name: 'Tambah', exact: true });
if (await mAdds.count()) { await mAdds.first().click(); await m.page.waitForTimeout(200); await mAdds.nth(1).click(); await m.page.waitForTimeout(300); }
await m.page.screenshot({ path: `${OUT}/pin-home-cart-mobile.png`, fullPage: true });
await layoutProbe(m.page, 'pin-home-cart-mobile');
console.log('MOBILE LOGS:', JSON.stringify(m.logs, null, 2));
await m.ctx.close();

// ---------- RIWAYAT DESKTOP ----------
const r = await newPage({ width: 1440, height: 900 });
await r.page.goto(BASE + '/riwayat', { waitUntil: 'networkidle' });
await r.page.waitForTimeout(900);
console.log('RIWAYAT TEXT (first 2000):\n' + (await r.page.locator('body').innerText()).slice(0, 2000));
await r.page.screenshot({ path: `${OUT}/pin-riwayat-desktop.png`, fullPage: true });
for (const [i, label] of [[1, 'week'], [2, 'month'], [3, 'year']]) {
  await r.page.getByRole('tab', { name: ['Harian', 'Mingguan', 'Bulanan', 'Tahunan'][i] }).click();
  await r.page.waitForTimeout(600);
  await r.page.screenshot({ path: `${OUT}/pin-riwayat-${label}-desktop.png`, fullPage: true });
}
await r.page.getByRole('tab', { name: 'Harian' }).click();
await r.page.waitForTimeout(600);
const firstPeriod = r.page.locator('.period-head').first();
if (await firstPeriod.count()) {
  await firstPeriod.click();
  await r.page.waitForTimeout(600);
  await r.page.screenshot({ path: `${OUT}/pin-riwayat-expanded-desktop.png`, fullPage: true });
  const firstTx = r.page.locator('.tx-head').first();
  if (await firstTx.count()) {
    await firstTx.click();
    await r.page.waitForTimeout(300);
    await r.page.screenshot({ path: `${OUT}/pin-riwayat-tx-open-desktop.png`, fullPage: true });
    await r.page.getByRole('button', { name: 'Lihat struk' }).first().click();
    await r.page.waitForTimeout(300);
    await r.page.screenshot({ path: `${OUT}/pin-receipt-modal-desktop.png`, fullPage: true });
  }
}
console.log('RIWAYAT DESKTOP LOGS:', JSON.stringify(r.logs, null, 2));
await r.ctx.close();

// ---------- RIWAYAT MOBILE ----------
const rm = await newPage({ width: 390, height: 844 });
await rm.page.goto(BASE + '/riwayat', { waitUntil: 'networkidle' });
await rm.page.waitForTimeout(900);
await rm.page.screenshot({ path: `${OUT}/pin-riwayat-mobile.png`, fullPage: true });
const headM = rm.page.locator('.period-head').first();
if (await headM.count()) {
  await headM.click();
  await rm.page.waitForTimeout(500);
  await rm.page.screenshot({ path: `${OUT}/pin-riwayat-expanded-mobile.png`, fullPage: true });
}
await layoutProbe(rm.page, 'pin-riwayat-mobile');
console.log('RIWAYAT MOBILE LOGS:', JSON.stringify(rm.logs, null, 2));

await browser.close();
