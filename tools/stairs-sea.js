// Dev check for Jack's report: "walking down the stairs facing the sea, the sea flashes".
// Walks down the east stairs at 60 Hz (frame loop stopped, ?autotest=1, seed 7) looking toward the
// sea, saves a frame every `every` steps and prints the average brightness of the sea part of each frame.
//   node tools/stairs-sea.js <outDir> [yaw] [every] [frames] [hide]
// hide: comma list of things to switch off for a test: mist, rain, shafts, sea.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { CHROME_ARGS } from './chrome-args.js';

const [out = 'shots_quick/stairs_sea', yawArg = '-2.2', everyArg = '2', framesArg = '160', hideArg = ''] = process.argv.slice(2);
const yaw = Number(yawArg), every = Number(everyArg), frames = Number(framesArg), hide = hideArg.split(',').filter(Boolean);
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5194, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
const rows = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`page error: ${e}`));
  await page.goto('http://localhost:5194/?autotest=1');
  await page.waitForFunction(() => window.__game?.autotest, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  // Start on the walkway at the top of the stairs, facing down them (south), turned toward the sea.
  await page.evaluate(([yaw, hide]) => {
    const g = window.__game, a = g.autotest, e = g.env;
    if (hide.includes('mist')) e.mist.forEach((m) => { m.visible = false; });
    if (hide.includes('rain')) e.rain.visible = false;
    if (hide.includes('shafts')) e.shafts.forEach((m) => { (m.mesh || m).visible = false; });
    if (hide.includes('sea')) e.sea.visible = false;
    a.g.setLoop(false); // the test steps time itself
    a.reset(); g.drones.clear();
    a.place([24, 2.4, -27.5], Math.PI, 0.0);
    a.run(0.3);
    g.player.yaw = yaw; // camera turned toward the sea while walking
  }, [yaw, hide]);
  // Jack's flashing sea (step 9, round 4): there must be exactly one visible sea surface at y = -2.2.
  // Two coplanar planes z-fight, and which one shows flips as the eye height changes.
  const seas = await page.evaluate(() => {
    const list = [];
    window.__game.scene.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry?.parameters?.width) return;
      const p = o.getWorldPosition(o.position.clone());
      if (Math.abs(p.y + 2.2) < 0.05 && o.geometry.parameters.width >= 500) list.push(`${o.name || 'unnamed'} ${o.geometry.parameters.width} m`);
    });
    return list;
  });
  console.log(`sea surfaces at y=-2.2: ${seas.length} (${seas.join(', ')}) -> ${seas.length === 1 ? 'PASS' : 'FAIL'}`);
  for (let i = 0; i < frames; i++) {
    const info = await page.evaluate((yaw) => {
      const g = window.__game, p = g.player;
      // Walk south (down the stairs) whatever way the camera faces: +Z split into forward and right input.
      // (player.js: forward = (-sin yaw, 0, -cos yaw), right = (cos yaw, 0, -sin yaw))
      const f = -Math.cos(yaw), r = -Math.sin(yaw), k = 1 / Math.max(Math.abs(f), Math.abs(r));
      p.input.f = f * k; p.input.r = r * k;
      g.step(1 / 60);
      return { y: +p.pos.y.toFixed(3), z: +p.pos.z.toFixed(3), cam: +g.camera.position.y.toFixed(3), ground: p.onGround, lag: +p.eyeLag.toFixed(3) };
    }, yaw);
    if (i % every === 0) {
      const file = join(out, `f${String(i).padStart(3, '0')}.png`);
      await page.screenshot({ path: file });
      const { channels } = await sharp(file).extract({ left: 0, top: 250, width: 1280, height: 250 }).stats();
      const lum = (channels[0].mean + channels[1].mean + channels[2].mean) / 3;
      rows.push({ i, ...info, lum: +lum.toFixed(1) });
    }
    if (info.z > -16.5) break;
  }
} finally {
  await browser.close();
  await server.close();
}
for (const r of rows) console.log(JSON.stringify(r));
console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors');
process.exit(0);
