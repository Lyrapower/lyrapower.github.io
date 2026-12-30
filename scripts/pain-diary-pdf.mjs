// Prints the sheet to PDF and makes the two preview pictures. Needs Playwright with Chrome and the Noto Sans CJK fonts.
// Usage: node scripts/pain-diary-pdf.mjs   (writes into public/pain-diary)
import { createHash } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { sheet } from './pain-diary.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const dir = resolve('public/pain-diary'), sums = {};
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage();
for (const s of ['hans', 'hant']) {
  const tmp = `${dir}/sheet.html`;
  writeFileSync(tmp, sheet(s));
  await page.goto('file://' + tmp);
  await page.pdf({ path: `${dir}/pain-diary-zh-${s}.pdf`, preferCSSPageSize: true, printBackground: true });
  rmSync(tmp);
  sums[s] = createHash('sha256').update(sheet(s)).digest('hex');
}
await browser.close();
writeFileSync('data/pain-diary.json', JSON.stringify(sums, null, 1) + '\n');
