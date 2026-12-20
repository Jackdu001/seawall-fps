// Dev check for the look pass: loads the game in headed Chrome, takes screenshots from a few
// fixed spots, and prints console errors and timing. Usage: node tools/look.js <outDir>
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { CHROME_ARGS } from './chrome-args.js';

const outDir = process.argv[2] || 'look';
mkdirSync(outDir, { recursive: true });
const server = await createServer({ server: { port: 5195, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now();
  await page.goto('http://localhost:5195/');
  await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
  console.log(`loaded in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.evaluate(() => { const g = window.__game; g.game.begin(); g.hud.hideScreen(); });
  const spots = [
    ['start', [0, 0, -6], 0, 0.0],
    ['containers', [-3, 0, -30], 0.35, 0.02],
    ['walkway', [24, 2.4, -50], 0.5, -0.05],
    ['uplink', [2, 0, -84], 0.05, 0.08],
    ['sea_west', [-27, 0, -40], 1.4, 0.05],
    ['back_south', [0, 0, -100], Math.PI, 0.02],
  ];
  for (const [name, pos, yaw, pitch] of spots) {
    await page.evaluate(([pos, yaw, pitch]) => {
      const g = window.__game;
      g.player.pos.set(...pos); g.player.vel.set(0, 0, 0); g.player.yaw = yaw; g.player.pitch = pitch;
      g.player.health = 100;
      for (let i = 0; i < 20; i++) g.step(1 / 60);
    }, [pos, yaw, pitch]);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${outDir}/${name}.png` });
  }
  // Drone close-up: put a drone 6 m in front of the camera.
  await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(0, 0, -30); g.player.yaw = 0; g.player.pitch = 0.12;
    const d = g.drones.alive[0];
    for (let i = 0; i < 3; i++) g.step(1 / 60);
    d.pos.set(0.5, 3.0, -37); d.vel.set(0, 0, 0); d.target.copy(d.pos); d.retarget = 99; d.fireIn = 99;
    g.step(1 / 60);
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${outDir}/drone.png` });
  // Feel checks: fire at a container (tracer, flash, sparks, scorch), then kill the drone (explosion).
  await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(-14, 0, -8); g.player.yaw = 0; g.player.pitch = -0.05;
    g.rifle.trigger = true;
    for (let i = 0; i < 8; i++) g.step(1 / 60);
    g.rifle.trigger = false;
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${outDir}/firing.png` });
  await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(0, 0, -30); g.player.yaw = 0; g.player.pitch = 0.12;
    const d = g.drones.alive[0];
    d.pos.set(0.5, 3.0, -40); d.vel.set(0, 0, 0);
    g.drones.damage(d, 999, d.pos.clone());
    for (let i = 0; i < 12; i++) g.step(1 / 60);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${outDir}/explosion.png` });
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 150; i++) g.step(1 / 60); });
  await page.screenshot({ path: `${outDir}/wreck.png` });
  // Timing: render 120 frames and report the average frame time.
  const perf = await page.evaluate(async () => {
    const g = window.__game;
    g.player.pos.set(0, 0, -20); g.player.yaw = 0; g.player.pitch = 0;
    const gl = g.renderer.getContext();
    const t = [];
    for (let i = 0; i < 120; i++) { const a = performance.now(); g.step(1 / 60); gl.finish(); t.push(performance.now() - a); }
    t.sort((x, y) => x - y);
    return { avg: t.reduce((x, y) => x + y, 0) / t.length, p95: t[Math.floor(t.length * 0.95)], calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, gpu: g.gpu };
  });
  console.log(JSON.stringify(perf));
  console.log('uplink model box', JSON.stringify(await page.evaluate(() => window.__game.level.uplinkModelBox)));
} finally {
  await browser.close();
  await server.close();
}
console.log(errors.length ? `CONSOLE:\n${[...new Set(errors)].join('\n')}` : 'no console errors');
