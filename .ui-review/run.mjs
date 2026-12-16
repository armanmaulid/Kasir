import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3000';
const OUT = '.ui-review/shots';
fs.mkdirSync(OUT, { recursive: true });

const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
const issues = [];

async function newPage(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => logs.push(`[reqfailed] ${r.url()} ${r.failure()?.errorText}`));
  page.on('dialog', async (d) => {
    logs.push(`[dialog:${d.type()}] ${d.message()}`);
    await d.dismiss();
  });
  return { ctx, page, logs };
}

async function inspect(page, tag) {
  const data = await page.evaluate(() => {
    const overflowX = document.documentElement.scrollWidth > window.innerWidth;
    const smallTargets = [...document.querySelectorAll('button, a, input, select')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.height < 36 || r.width < 36) && !el.closest('.tx-head');
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ').join('.') : ''} "${(el.textContent || el.getAttribute('placeholder') || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`;
      });
    const unlabeled = [...document.querySelectorAll('input, select, textarea')]
      .filter((el) => {
        if (el.getAttribute('aria-label')) return false;
        if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
        if (el.closest('label')) return false;
        return !el.getAttribute('placeholder');
      })
      .map((el) => el.outerHTML.slice(0, 100));
    const tinyText = [...document.querySelectorAll('body *')]
      .filter((el) => el.children.length === 0 && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 12)
      .map((el) => `${el.tagName.toLowerCase()}.${el.className} "${el.textContent.trim().slice(0, 30)}" ${getComputedStyle(el).fontSize}`)
      .slice(0, 20);
    return { overflowX, scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, smallTargets, unlabeled, tinyText };
  });
  console.log(`\n== ${tag} ==`);
  console.log(JSON.stringify(data, null, 2));
  issues.push({ tag, ...data });
}

// ---------- DESKTOP ----------
const d = await newPage({ width: 1440, height: 900 });
await d.page.goto(BASE + '/', { waitUntil: 'networkidle' });
await d.page.waitForTimeout(800);
console.log('HOME TEXT:', (await d.page.locator('body').innerText()).slice(0, 1500));
await d.page.screenshot({ path: `${OUT}/home-desktop.png`, fullPage: true });
await inspect(d.page, 'home-desktop');

// modal settings
await d.page.getByRole('button', { name: 'Info Toko' }).click();
await d.page.waitForTimeout(300);
await d.page.screenshot({ path: `${OUT}/settings-modal-desktop.png`, fullPage: true });
await inspect(d.page, 'settings-modal-desktop');
await d.page.getByRole('button', { name: 'Batal' }).click();
await d.page.waitForTimeout(200);

// bundle modal
await d.page.getByRole('button', { name: /Buat Paket/ }).click();
await d.page.waitForTimeout(300);
await d.page.screenshot({ path: `${OUT}/bundle-modal-desktop.png`, fullPage: true });
await inspect(d.page, 'bundle-modal-desktop');
await d.page.getByRole('button', { name: 'Batal' }).click();
await d.page.waitForTimeout(200);

// add first product to cart if any
const addBtns = d.page.getByRole('button', { name: 'Tambah', exact: true });
const addCount = await addBtns.count();
console.log('ADD BUTTONS:', addCount);
if (addCount > 0) {
  await addBtns.first().click();
  await d.page.waitForTimeout(400);
  await d.page.screenshot({ path: `${OUT}/home-cart-filled-desktop.png`, fullPage: true });
  await d.page.getByRole('button', { name: 'Uang Pas' }).click();
  await d.page.waitForTimeout(300);
  await d.page.screenshot({ path: `${OUT}/home-paid-desktop.png`, fullPage: true });
  await inspect(d.page, 'home-cart-filled-desktop');
}
console.log('DESKTOP LOGS:', JSON.stringify(d.logs, null, 2));
await d.ctx.close();

// ---------- MOBILE ----------
const m = await newPage({ width: 390, height: 844 });
await m.page.goto(BASE + '/', { waitUntil: 'networkidle' });
await m.page.waitForTimeout(800);
await m.page.screenshot({ path: `${OUT}/home-mobile.png`, fullPage: true });
await inspect(m.page, 'home-mobile');
if (await m.page.getByRole('button', { name: 'Info Toko' }).isVisible()) {
  await m.page.getByRole('button', { name: 'Info Toko' }).click();
  await m.page.waitForTimeout(300);
  await m.page.screenshot({ path: `${OUT}/settings-modal-mobile.png`, fullPage: true });
  await m.page.getByRole('button', { name: 'Batal' }).click();
}
console.log('MOBILE LOGS:', JSON.stringify(m.logs, null, 2));
await m.ctx.close();

// ---------- RIWAYAT ----------
const r = await newPage({ width: 1440, height: 900 });
await r.page.goto(BASE + '/riwayat', { waitUntil: 'networkidle' });
await r.page.waitForTimeout(800);
console.log('RIWAYAT TEXT:', (await r.page.locator('body').innerText()).slice(0, 1200));
await r.page.screenshot({ path: `${OUT}/riwayat-desktop.png`, fullPage: true });
await inspect(r.page, 'riwayat-desktop');
const firstPeriod = r.page.locator('.period-head').first();
if (await firstPeriod.count()) {
  await firstPeriod.click();
  await r.page.waitForTimeout(500);
  await r.page.screenshot({ path: `${OUT}/riwayat-expanded-desktop.png`, fullPage: true });
  const firstTx = r.page.locator('.tx-head').first();
  if (await firstTx.count()) {
    await firstTx.click();
    await r.page.waitForTimeout(300);
    await r.page.screenshot({ path: `${OUT}/riwayat-tx-open-desktop.png`, fullPage: true });
    await r.page.getByRole('button', { name: 'Lihat struk' }).first().click();
    await r.page.waitForTimeout(300);
    await r.page.screenshot({ path: `${OUT}/receipt-modal-desktop.png`, fullPage: true });
    await inspect(r.page, 'receipt-modal-desktop');
  }
}
await inspect(r.page, 'riwayat-desktop');
const rm = await newPage({ width: 390, height: 844 });
await rm.page.goto(BASE + '/riwayat', { waitUntil: 'networkidle' });
await rm.page.waitForTimeout(800);
await rm.page.screenshot({ path: `${OUT}/riwayat-mobile.png`, fullPage: true });
await inspect(rm.page, 'riwayat-mobile');
console.log('RIWAYAT LOGS:', JSON.stringify(r.logs, null, 2), JSON.stringify(rm.logs, null, 2));

await browser.close();
