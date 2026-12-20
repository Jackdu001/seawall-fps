// Opens the game in Jack's real Chrome (headed) and prints which GPU WebGL uses.
// Plan 6.3: it must mention NVIDIA / RTX 4070.
import { createServer } from 'vite';
import { chromium } from 'playwright';

export const CHROME_ARGS = [
  '--ignore-gpu-blocklist',
  '--enable-gpu-rasterization',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
];

const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto('http://localhost:5199/');
  // The game reports its GPU as window.__game.gpu (window.__gpu was the step-1 placeholder).
  await page.waitForFunction(() => window.__game?.gpu || window.__gpu, null, { timeout: 30000 });
  const gpu = await page.evaluate(() => window.__game?.gpu || window.__gpu);
  const ok = /nvidia|rtx/i.test(gpu);
  console.log(`GPU: ${gpu}`);
  console.log(ok ? 'GPU CHECK: OK (NVIDIA)' : 'GPU CHECK: NOT NVIDIA (Chrome is on the built-in GPU)');
  process.exitCode = ok ? 0 : 2;
} finally {
  await browser.close();
  await server.close();
}
