// `npm run shots` (plan 7.1): opens the game with ?autotest=1 in Jack's real Chrome (headed, real GPU),
// takes the 6 camera-spot screenshots, runs the walk-and-shoot route, and writes to shots/:
//   01_dock_overview.png ... 06_uplink_door.png   the 6 screenshots (old ones are deleted first)
//   report.md      frame times, walk results, checks (PASS/FAIL), for Jack and the shot-checker
//   errors.log     console errors and warnings, page errors, autotest errors ("none" if clean)
//   report.json    everything above plus every frame time, for later comparison
// Exit code 0 = all checks PASS, 1 = something failed.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHROME_ARGS } from './chrome-args.js';

const OUT = 'shots';
const PORT = 5190;
const SPOTS = ['dock_overview', 'walkway', 'firing_drone', 'drone_explosion', 'hud_combat', 'uplink_door'];
const BUDGET = 1000 / 60; // 16.7 ms per frame = 60 fps

// Keep only the newest round (plan 7.2): clear the folder's old files first.
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) rmSync(join(OUT, f), { recursive: true, force: true });

const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const consoleErrors = [];
const report = { when: new Date().toISOString(), spots: [], checks: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleErrors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => consoleErrors.push(`page error: ${e.stack || e}`));

  // Load: wait until every asset is in and the shader warm-up is done (window.__game appears after both).
  const t0 = Date.now();
  await page.goto(`http://localhost:${PORT}/?autotest=1`);
  await page.waitForFunction(() => window.__game?.autotest, null, { timeout: 120000 });
  report.loadSeconds = +((Date.now() - t0) / 1000).toFixed(1);
  report.gpu = await page.evaluate(() => window.__game.gpu);
  console.log(`loaded in ${report.loadSeconds} s on ${report.gpu}`);
  await page.waitForTimeout(1500);

  // Part 1: the 6 camera spots.
  for (const [i, name] of SPOTS.entries()) {
    const info = await page.evaluate((n) => window.__game.autotest.spot(n), name);
    const file = `${String(i + 1).padStart(2, '0')}_${name}.png`;
    await page.screenshot({ path: join(OUT, file) });
    report.spots.push({ file, ...info });
    console.log(`shot ${file}: ${info.objective}, ${info.drones} drones, health ${info.health}, ammo ${info.ammo}`);
  }

  // Part 2: the walk-and-shoot route, on the real frame loop.
  await page.evaluate(() => window.__game.autotest.startWalk());
  await page.waitForFunction(() => window.__game.autotest.done, null, { timeout: 240000, polling: 500 });
  report.walk = await page.evaluate(() => window.__game.autotest.result());
  report.walk.errors.forEach((e) => consoleErrors.push(e));
} finally {
  await browser.close();
  await server.close();
}

// ---------- frame times (walk only; the spots step time by hand) ----------
const frames = report.walk.frames.slice(30); // skip the first half second after the loop restarts
const sorted = [...frames].sort((a, b) => a - b);
const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const ft = report.frameTimes = {
  frames: frames.length,
  avg: +(frames.reduce((a, b) => a + b, 0) / frames.length).toFixed(2),
  p50: +pct(0.5).toFixed(2), p95: +pct(0.95).toFixed(2), p99: +pct(0.99).toFixed(2), worst: +sorted[sorted.length - 1].toFixed(2),
  over16_7: frames.filter((t) => t > BUDGET).length, over33_3: frames.filter((t) => t > 2 * BUDGET).length,
};

// ---------- checks ----------
const w = report.walk, is = w.issues, st = w.stats;
const check = (name, ok, info = '') => report.checks.push({ name, ok, info });
check('no console errors or warnings', consoleErrors.length === 0, `${consoleErrors.length} found`);
check('6 screenshots saved', report.spots.length === 6);
check('walk finished', w.done === 'done', `ended: ${w.done}`);
check('walk reached every waypoint', w.waypointsReached === w.waypointsTotal - 1, `${w.waypointsReached + 1} of ${w.waypointsTotal}`);
check('never stuck on the route', is.stuck.length === 0, is.stuck.map((s) => `waypoint ${s.waypoint} at (${s.at})`).join('; '));
check('never inside a solid box', is.insideBox === 0, is.insideBoxAt || '');
check('never off the map or through the deck', is.offMap === 0, `${is.offMap} frames`);
check('wave 1 cleared and wave 2 started', w.log.some((l) => l.includes('state -> reach')) && w.log.some((l) => l.includes('state -> wave2')));
check('drones shot at the player', st.droneShots > 0, `${st.droneShots} shots, ${st.boltHitsOnPlayer} hits, ${st.damageTaken.toFixed(0)} damage`);
check('the robot hit and killed drones', st.droneHits > 0 && st.kills >= 4, `${st.shotsFired} shots fired, ${st.droneHits} hits, ${st.kills} kills`);
check('drones never inside a solid box', is.droneInBox === 0, is.droneInBoxAt || '');
check('drones stayed above the deck', is.droneTooLow === 0, `${is.droneTooLow} frames below 2 m`);
check('average frame time under 16.7 ms (plan 7.2)', ft.avg < BUDGET, `${ft.avg} ms`);
check('95% of frames under 16.7 ms', ft.p95 < BUDGET, `${ft.p95} ms`);
const pass = report.checks.every((c) => c.ok);
report.pass = pass;

// ---------- write the files ----------
writeFileSync(join(OUT, 'errors.log'), consoleErrors.length ? [...new Set(consoleErrors)].join('\n') + '\n' : 'none\n');
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const md = [
  `# Shots report (${report.when})`,
  '',
  `Result: **${pass ? 'PASS' : 'FAIL'}**. GPU: ${report.gpu}. Loaded in ${report.loadSeconds} s. 1920x1080.`,
  '',
  '## Checks',
  ...report.checks.map((c) => `- ${c.ok ? 'PASS' : 'FAIL'}  ${c.name}${c.info ? ` (${c.info})` : ''}`),
  '',
  '## Frame times (walk-and-shoot route, real frame loop)',
  `${ft.frames} frames over ${w.seconds} s: average ${ft.avg} ms, median ${ft.p50}, 95% ${ft.p95}, 99% ${ft.p99}, worst ${ft.worst}.`,
  `Frames over 16.7 ms: ${ft.over16_7}. Over 33.3 ms: ${ft.over33_3}. (Budget for 60 fps: 16.7 ms.)`,
  '',
  '## Screenshots',
  ...report.spots.map((s) => `- ${s.file}: objective "${s.objective}", state ${s.state}, ${s.drones} drones, health ${Math.ceil(s.health)}, ammo ${s.ammo}`),
  '',
  '## Walk log',
  ...w.log.map((l) => `- ${l}`),
  '',
  `Min drone distance to the player: ${w.minDroneDist} m. Robot health kept at or above 35: topped up ${is.healthFloorHits} times.`,
  '',
  `Errors: see errors.log (${consoleErrors.length ? `${consoleErrors.length} lines` : 'none'}).`,
  '',
].join('\n');
writeFileSync(join(OUT, 'report.md'), md);
console.log(md);
process.exitCode = pass ? 0 : 1;
