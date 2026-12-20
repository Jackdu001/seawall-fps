// Measures the camera's up/down movement while walking: on the dock floor and on the raised walkway.
// Prints how many up/down swings happen per second and how big they are. Used to check head bob.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CHROME_ARGS } from './chrome-args.js';

const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto('http://localhost:5198/?autotest=1');
  await page.waitForFunction(() => window.__game);
  const res = await page.evaluate(() => {
    const g = window.__game;
    g.game.begin();
    const walk = (x, y, z, yaw, sec) => {
      g.player.pos.set(x, y, z); g.player.vel.set(0, 0, 0); g.player.yaw = yaw; g.player.input.f = 1;
      for (let i = 0; i < 30; i++) { g.player.health = 100; g.step(1 / 60); } // get up to speed
      const ys = [], feet = [], ground = [];
      for (let i = 0; i < sec * 60; i++) {
        g.player.health = 100; g.step(1 / 60);
        ys.push(g.camera.position.y); feet.push(g.player.pos.y); ground.push(g.player.onGround ? 1 : 0);
      }
      g.player.input.f = 0;
      // Count direction changes of the camera height (each full bob = 2 changes).
      let turns = 0, prev = 0;
      for (let i = 1; i < ys.length; i++) { const d = Math.sign(ys[i] - ys[i - 1]); if (d && prev && d !== prev) turns++; if (d) prev = d; }
      const span = (a) => +(Math.max(...a) - Math.min(...a)).toFixed(3);
      return { bobsPerSec: +(turns / 2 / sec).toFixed(2), camSpan: span(ys), feetSpan: span(feet), airFrames: ground.filter((v) => !v).length, end: g.player.pos.toArray().map((v) => +v.toFixed(2)) };
    };
    return { floor: walk(0, 0, -30, 0, 2), walkway: walk(24, 2.4, -30, 0, 2) };
  });
  console.log(JSON.stringify(res, null, 1));
} finally { await browser.close(); await server.close(); }
