// M4 check: frame time at the busiest moments. Measures several scenes, each 180 frames
// (step + gl.finish, like look.js), and reports average, 95th percentile and worst frame.
// 60 fps needs every frame under 16.7 ms.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CHROME_ARGS } from './chrome-args.js';

const server = await createServer({ server: { port: 5196, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:5196/?autotest=1');
  await page.waitForFunction(() => window.__game);
  const res = await page.evaluate(() => {
    const g = window.__game, gl = g.renderer.getContext();
    g.game.begin(); g.hud.hideScreen();
    const measure = (n, each) => {
      const t = [];
      for (let i = 0; i < n; i++) { each?.(i); g.player.health = 100; const a = performance.now(); g.step(1 / 60); gl.finish(); t.push(performance.now() - a); }
      const worstAt = t.indexOf(Math.max(...t));
      t.sort((x, y) => x - y);
      return { worstAt, avg: +(t.reduce((x, y) => x + y, 0) / n).toFixed(2), p95: +t[Math.floor(n * 0.95)].toFixed(2), worst: +t[n - 1].toFixed(2), calls: g.renderer.info.render.calls };
    };
    const out = {};
    for (let i = 0; i < 30; i++) g.step(1 / 60); // warm up shaders
    // 1. Looking down the whole dock (most of the level in view).
    g.player.pos.set(0, 0, -4); g.player.yaw = 0; g.player.pitch = -0.05;
    out.wholeDock = measure(180);
    // 2. Firing non-stop at a container wall: tracers, sparks, scorches, shells, sounds.
    g.player.pos.set(-14, 0, -10); g.player.yaw = 0;
    out.firing = measure(180, () => { g.rifle.trigger = true; if (g.rifle.ammo === 0) g.rifle.reset(); });
    g.rifle.trigger = false;
    // 3. Four explosions at once, then their smoke and debris.
    g.player.pos.set(0, 0, -20); g.player.yaw = 0;
    out.explosions = measure(180, (i) => { if (i % 45 === 0) for (let k = 0; k < 4; k++) g.fx.explosion(new THREE_V(k * 4 - 6, 4, -34), g.fx.shellMat); });
    // 4. Up on the walkway looking across the sea (sea, rain, mist, cranes).
    g.player.pos.set(24, 2.4, -50); g.player.yaw = Math.PI / 2;
    out.seaView = measure(180);
    return out;
    function THREE_V(x, y, z) { return g.camera.position.clone().set(x, y, z); }
  });
  console.log(JSON.stringify(res, null, 1));
  const worst = Math.max(...Object.values(res).map((r) => r.p95));
  console.log(worst < 16.7 ? `STRESS TEST: PASS (worst 95th percentile ${worst} ms, 60 fps needs under 16.7)` : `STRESS TEST: FAIL (95th percentile ${worst} ms)`);
} finally { await browser.close(); await server.close(); }
console.log(errors.length ? `CONSOLE:\n${[...new Set(errors)].join('\n')}` : 'no console errors');
