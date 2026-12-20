// Screenshots tools/preview.html for each model into the given folder.
// Usage: node tools/preview-models.js <outDir> name1 name2 ...
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { CHROME_ARGS } from './chrome-args.js';

const [outDir, ...names] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const server = await createServer({ server: { port: 5196, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 520 } });
  page.on('pageerror', (e) => console.log('pageerror', String(e)));
  for (const n of names) {
    await page.goto(`http://localhost:5196/tools/preview.html?m=${n}`);
    await page.waitForFunction(() => window.__done, null, { timeout: 60000 });
    await page.waitForTimeout(500);
    console.log(await page.evaluate(() => document.getElementById('info').textContent.split('\n')[0] + ' | ' + document.getElementById('info').textContent.split('\n')[2]));
    await page.screenshot({ path: `${outDir}/${n}.png` });
  }
} finally {
  await browser.close();
  await server.close();
}
