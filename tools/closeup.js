// Dev check: screenshots from any spots, for looking closely at one thing.
//   node tools/closeup.js <outDir> name:x,y,z,yaw,pitch [...]
// A name ending in '+drones' keeps wave 1's drones (so the game stays in wave 1).
// Uses ?autotest=1 (seed 7, frame loop stopped) on port 5192 at 1920x1080.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CHROME_ARGS } from './chrome-args.js';

const [out = 'shots_quick/closeup', ...specs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5192, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`page error: ${e}`));
  await page.goto('http://localhost:5192/?autotest=1');
  await page.waitForFunction(() => window.__game?.autotest, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  for (const spec of specs) {
    const [name, nums] = spec.split(':');
    const [x, y, z, yaw, pitch] = nums.split(',').map(Number);
    await page.evaluate(([x, y, z, yaw, pitch, keep]) => {
      const a = window.__game.autotest;
      a.reset();
      if (keep) window.__game.drones.alive.forEach((d) => { d.fireIn = 999; });
      else window.__game.drones.clear();
      a.place([x, y, z], yaw, pitch);
      a.run(0.5);
    }, [x, y, z, yaw, pitch, name.endsWith('+drones')]);
    const file = join(out, `${name.replace('+drones', '')}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
process.exit(errors.length ? 1 : 0);
