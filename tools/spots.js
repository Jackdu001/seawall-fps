// Quick look: capture only some of the autotest camera spots (no walk), for checking a change.
//   node tools/spots.js <outDir> [spot ...]     (default: all 6 spots)
// Same Chrome, flags, size and seed as `npm run shots`, so the pictures compare 1:1 with shots/.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CHROME_ARGS } from './chrome-args.js';

const ALL = ['dock_overview', 'walkway', 'firing_drone', 'drone_explosion', 'hud_combat', 'uplink_door'];
const [out = 'shots_quick', ...picked] = process.argv.slice(2);
const names = picked.length ? picked : ALL;
mkdirSync(out, { recursive: true });

const server = await createServer({ server: { port: 5191, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`page error: ${e}`));
  await page.goto('http://localhost:5191/?autotest=1');
  await page.waitForFunction(() => window.__game?.autotest, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  for (const n of names) {
    const info = await page.evaluate((s) => window.__game.autotest.spot(s), n);
    const file = join(out, `${String(ALL.indexOf(n) + 1).padStart(2, '0')}_${n}.png`);
    await page.screenshot({ path: file });
    console.log(`${file}: ${info.objective}, ${info.drones} drones`);
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
process.exit(errors.length ? 1 : 0);
