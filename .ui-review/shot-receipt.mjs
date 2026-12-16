import { chromium } from 'playwright';
import fs from 'node:fs';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
for (const [name, vp] of [['desktop', { width: 1440, height: 950 }], ['mobile', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' });
  await page.locator('#kasir-email').fill(process.env.KASIR_EMAIL);
  await page.locator('#kasir-password').fill(process.env.KASIR_PASS);
  await page.getByRole('button', { name: 'Masuk ke Kasir' }).click();
  await page.locator('.app-shell').waitFor({ timeout: 15000 });
  await page.goto('http://localhost:3000/riwayat', { waitUntil: 'domcontentloaded' });
  await page.locator('.period-head').first().waitFor({ timeout: 15000 });
  await page.locator('.period-head').first().click();
  await page.locator('.tx-head').first().waitFor({ timeout: 10000 });
  await page.locator('.tx-head').first().click();
  await page.getByRole('button', { name: 'Lihat struk' }).first().click();
  await page.locator('.receipt-print').waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `.ui-review/shots/receipt-${name}.png` });
  await ctx.close();
}
await browser.close();
console.log('shots done');
