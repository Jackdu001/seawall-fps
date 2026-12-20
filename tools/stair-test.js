// Stairs must feel smooth (step 9, Jack's note: walking UP the east stairs was glitchy).
// Walks and sprints up the 8 steps (and walks back down) at 60 and 144 steps a second, and records
// the camera height every frame. Each step is 0.3 m; if the camera jumps the full 0.3 m in one
// frame, the view jerks. PASS if the camera never moves up or down faster than 7 m/s in one frame
// (the old snap was 18 m/s at 60 fps and 43 m/s at 144 fps), the player reaches the top
// (and the bottom going down), and the camera settles back to eye height.
// Usage: node tools/stair-test.js
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CHROME_ARGS } from './chrome-args.js';

const LIMIT = 7; // m/s, fastest allowed camera rise or drop in one frame
const server = await createServer({ server: { port: 5193, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
let runs;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:5193/');
  await page.waitForFunction(() => window.__game);
  runs = await page.evaluate(() => {
    const g = window.__game, p = g.player, cam = g.camera;
    g.hud.hideScreen();
    g.game.begin();
    g.drones.clear();
    const out = [];
    const cases = [
      { name: 'walk up', from: [24, 0, -17], yaw: 0, sprint: false, hz: 60, want: 2.4 },
      { name: 'sprint up', from: [24, 0, -17], yaw: 0, sprint: true, hz: 60, want: 2.4 },
      { name: 'walk up (144 Hz)', from: [24, 0, -17], yaw: 0, sprint: false, hz: 144, want: 2.4 },
      { name: 'walk down', from: [24, 2.4, -27], yaw: Math.PI, sprint: false, hz: 60, want: 0 },
    ];
    for (const c of cases) {
      p.reset();
      p.pos.set(...c.from); p.yaw = c.yaw; p.pitch = 0; p.vel.set(0, 0, 0);
      for (let i = 0; i < 10; i++) g.step(1 / c.hz); // settle
      p.input.f = 1; p.input.sprint = c.sprint;
      const dt = 1 / c.hz, ys = [];
      let maxSpeed = 0, maxAt = 0, prev = cam.position.y;
      for (let i = 0; i < 2.2 * c.hz; i++) {
        g.step(dt);
        const y = cam.position.y, v = Math.abs(y - prev) / dt;
        if (v > maxSpeed) { maxSpeed = v; maxAt = +p.pos.z.toFixed(2); }
        ys.push(+y.toFixed(3)); prev = y;
      }
      p.input.f = 0; p.input.sprint = false;
      for (let i = 0; i < c.hz; i++) g.step(dt); // stand still 1 s
      const settled = Math.abs(cam.position.y - (p.pos.y + 1.65));
      out.push({ ...c, maxSpeed: +maxSpeed.toFixed(2), maxAt, endY: +p.pos.y.toFixed(2), endZ: +p.pos.z.toFixed(2), settled: +settled.toFixed(3) });
    }
    return out;
  });
} finally {
  await browser.close();
  await server.close();
}
let fails = 0;
for (const r of runs) {
  const ok = r.maxSpeed <= LIMIT && Math.abs(r.endY - r.want) < 0.05 && r.settled < 0.02;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.name}: fastest camera move ${r.maxSpeed} m/s (limit ${LIMIT}) at z ${r.maxAt}; ended at height ${r.endY} m (want ${r.want}), z ${r.endZ}; camera settled within ${r.settled} m`);
}
const okE = errors.length === 0;
if (!okE) fails++;
console.log(`${okE ? 'PASS' : 'FAIL'}  no console errors ${okE ? '' : errors.join(' | ')}`);
process.exit(fails ? 1 : 0);
