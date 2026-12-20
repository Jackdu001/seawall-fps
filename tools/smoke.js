// Quick dev check: open the game in headed Chrome, start a round from code, simulate a few
// seconds, screenshot, and print any console errors. (The full test is `npm run shots`, step 6.)
// Usage: node tools/smoke.js [out.png]
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CHROME_ARGS } from './chrome-args.js';

const out = process.argv[2] || 'smoke.png';
const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:5198/');
  await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
  const report = await page.evaluate(() => {
    const g = window.__game;
    g.game.begin();
    g.hud.hideScreen();
    g.player.yaw = 0;
    // walk forward 3 s while firing, then look at the nearest drone
    g.player.input.f = 1;
    g.rifle.trigger = true;
    for (let i = 0; i < 180; i++) g.step(1 / 60);
    g.player.input.f = 0; g.rifle.trigger = false;
    const d = g.drones.alive[0];
    if (d) {
      const e = g.camera.position;
      g.player.yaw = Math.atan2(-(d.pos.x - e.x), -(d.pos.z - e.z));
      g.player.pitch = Math.atan2(d.pos.y - e.y, Math.hypot(d.pos.x - e.x, d.pos.z - e.z));
    }
    g.rifle.trigger = true;
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    g.rifle.trigger = false;
    g.step(1 / 60);
    return { state: g.game.state, pos: g.player.pos.toArray().map((v) => +v.toFixed(2)), health: g.player.health,
      ammo: g.rifle.ammo, drones: g.drones.alive.length, kills: g.game.kills, gpu: g.gpu };
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out });
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
  await server.close();
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no console errors');
