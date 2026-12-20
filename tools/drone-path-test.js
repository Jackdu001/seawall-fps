// Drones must never fly through solid things (step 9 fix: a drone flew through the uplink building).
// Spawns 2 drones at every spawn point, puts the player at 4 places (incl. right at the uplink door,
// which pulls drones over the building), and simulates 30 s at each place for 2 seeds, at 60 steps a second.
// FAIL if a drone's centre ever comes within 0.5 m of a solid box (the body would show through it).
// Usage: node tools/drone-path-test.js
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CHROME_ARGS } from './chrome-args.js';

const server = await createServer({ server: { port: 5194, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
let r;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:5194/');
  await page.waitForFunction(() => window.__game);
  r = await page.evaluate(async () => {
    const g = window.__game;
    const { rng } = await import('/src/rng.js');
    const Box3 = g.level.colliders[0].box.constructor, Vec3 = g.player.pos.constructor; // three.js classes
    const places = [[0, 0, -100], [0, 0, -104], [24, 2.4, -60], [-5, 0, -40]];
    const out = { inside: 0, first: null, frames: 0, low: 0, minTopOverUplink: null, overUplink: 0 };
    const eb = new Box3();
    g.hud.hideScreen();
    for (const seed of [7, 23]) {
      for (const [x, y, z] of places) {
        rng.reseed(seed);
        g.game.begin();
        g.drones.clear();
        for (const sp of g.level.spawns) { g.drones.spawn(sp.clone()); g.drones.spawn(sp.clone().add(new Vec3(2, 1, 2))); }
        g.player.pos.set(x, y, z);
        for (let i = 0; i < 30 * 60; i++) {
          g.player.health = 100; g.player.alive = true; g.player.pos.set(x, y, z); g.player.vel.set(0, 0, 0);
          g.step(1 / 60);
          out.frames++;
          for (const d of g.drones.alive) {
            if (d.pos.y < 2.0) out.low++;
            if (Math.abs(d.pos.x) < 14 && d.pos.z < -108 && d.pos.z > -120) out.overUplink++;
            for (const c of g.level.colliders) {
              if (c.name === 'deck') continue;
              if (eb.copy(c.box).expandByScalar(0.5).containsPoint(d.pos)) {
                out.inside++;
                out.first ??= `seed ${seed}, player at (${x},${y},${z}), t=${(i / 60).toFixed(1)}s: drone ${d.id} in ${c.name} at (${d.pos.x.toFixed(1)}, ${d.pos.y.toFixed(1)}, ${d.pos.z.toFixed(1)})`;
              }
            }
          }
        }
      }
    }
    return out;
  });
} finally {
  await browser.close();
  await server.close();
}
console.log(`${r.frames} simulated frames, 14 drones each; drone-frames over the uplink roof area: ${r.overUplink}`);
const ok1 = r.inside === 0, ok2 = r.low === 0, ok3 = errors.length === 0;
console.log(`${ok1 ? 'PASS' : 'FAIL'}  drones never inside a solid box ${ok1 ? '' : `(${r.inside} drone-frames; first: ${r.first})`}`);
console.log(`${ok2 ? 'PASS' : 'FAIL'}  drones stay above 2 m ${ok2 ? '' : `(${r.low} drone-frames)`}`);
console.log(`${ok3 ? 'PASS' : 'FAIL'}  no console errors ${ok3 ? '' : errors.join(' | ')}`);
process.exit(ok1 && ok2 && ok3 ? 0 : 1);
