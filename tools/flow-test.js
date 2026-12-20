// Plays the whole game flow from code, at 60 steps per simulated second:
// wave 1 -> reach the uplink -> defend 60 s -> win; then a second round where the player stands still and dies.
// Prints PASS/FAIL per check. Usage: node tools/flow-test.js
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CHROME_ARGS } from './chrome-args.js';

const server = await createServer({ server: { port: 5197, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
let fails = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); if (!ok) fails++; };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:5197/');
  await page.waitForFunction(() => window.__game);

  const r = await page.evaluate(() => {
    const g = window.__game, out = { states: [] };
    g.game.onStateChange = ((prev) => (s) => { out.states.push(`${s}@${g.game.time.toFixed(1)}`); prev?.(s); })(g.game.onStateChange);
    g.game.begin();
    g.hud.hideScreen();
    const aimAt = (p) => {
      const e = g.camera.position;
      g.player.yaw = Math.atan2(-(p.x - e.x), -(p.z - e.z));
      g.player.pitch = Math.atan2(p.y - e.y, Math.hypot(p.x - e.x, p.z - e.z));
    };
    const run = (sec, fn) => { for (let i = 0; i < sec * 60; i++) { fn?.(); g.step(1 / 60); if (g.game.state === 'win' || g.game.state === 'lose') return; } };
    // Wave 1: aim-bot the nearest drone, with god mode so the flow test doesn't depend on luck.
    const god = () => { g.player.health = 100; };
    run(60, () => { god(); const d = g.drones.alive.sort((a, b) => a.pos.distanceTo(g.camera.position) - b.pos.distanceTo(g.camera.position))[0]; if (d) { aimAt(d.pos); g.rifle.trigger = true; } else g.rifle.trigger = false; if (g.game.state !== 'wave1') return; });
    out.afterWave1 = { state: g.game.state, kills: g.game.kills, time: +g.game.time.toFixed(1) };
    // Walk to the uplink door along x = 0 (teleport past cover to keep the test simple).
    g.rifle.trigger = false;
    g.player.pos.set(0, 0, -96);
    g.player.yaw = 0; g.player.input.f = 1;
    run(8, () => { god(); if (g.game.state === 'wave2') g.player.input.f = 0; });
    g.player.input.f = 0;
    out.reached = { state: g.game.state, pos: g.player.pos.toArray().map((v) => +v.toFixed(1)) };
    // Defend: keep shooting until the timer runs out.
    run(75, () => { god(); const d = g.drones.alive[0]; if (d) { aimAt(d.pos); g.rifle.trigger = true; } else g.rifle.trigger = false; });
    out.end = { state: g.game.state, kills: g.game.kills, door: +g.level.doorOpen.toFixed(2), screen: document.getElementById('screen').dataset.kind };
    // Round 2: stand still, no god mode: must lose.
    g.game.begin(); g.hud.hideScreen(); g.rifle.trigger = false;
    run(240);
    out.lose = { state: g.game.state, health: g.player.health, time: +g.game.time.toFixed(1), screen: document.getElementById('screen').dataset.kind };
    // Collision: walk into a container from the side and check we stop outside it.
    g.game.begin(); g.hud.hideScreen();
    g.player.pos.set(-14, 0, -12); g.player.yaw = 0; g.player.input.f = 1;
    run(3, god); g.player.input.f = 0;
    out.blocked = +g.player.pos.z.toFixed(2);
    // Walkway: climb the stairs at x = 24 from the south and walk north on top.
    g.player.pos.set(24, 0, -17); g.player.yaw = 0; g.player.input.f = 1;
    run(4, god); g.player.input.f = 0;
    out.walkway = g.player.pos.toArray().map((v) => +v.toFixed(2));
    // Locked door (polish round 4, Jack: the door "doesn't open"): during wave 1 the door stays shut,
    // a message says why near it, and the light bar is red; once wave 1 is cleared the bar turns amber.
    g.game.begin(); g.hud.hideScreen();
    const notice = document.getElementById('notice');
    const bar = () => g.level.doorBar?.material.emissive.getHexString();
    g.player.pos.set(0, 0, -97); g.player.yaw = 0; g.player.vel.set(0, 0, 0);
    run(1, god);
    out.locked = { state: g.game.state, door: g.level.doorOpen, shown: notice?.classList.contains('show'), text: notice?.textContent, bar: bar() };
    g.player.pos.set(0, 0, -60);
    run(0.5, god);
    out.lockedAway = notice?.classList.contains('show');
    g.drones.clear();
    run(0.2, god);
    out.unlocked = { state: g.game.state, shown: notice?.classList.contains('show'), bar: bar() };
    return out;
  });
  console.log(JSON.stringify(r));
  check('wave 1 cleared -> reach', r.afterWave1.state === 'reach' && r.afterWave1.kills === 4, JSON.stringify(r.afterWave1));
  check('reaching the door starts wave 2', r.reached.state === 'wave2', JSON.stringify(r.reached));
  check('defend 60 s -> win screen', r.end.state === 'win' && r.end.screen === 'win', JSON.stringify(r.end));
  check('door opened', r.end.door === 1);
  check('standing still -> lose screen', r.lose.state === 'lose' && r.lose.health === 0 && r.lose.screen === 'lose', JSON.stringify(r.lose));
  check('container blocks the player', r.blocked > -14.78 + 0.0 && r.blocked < -14.3, `z=${r.blocked} (container face at -14.78, radius 0.4)`);
  check('locked door: shut in wave 1, says why, red bar', r.locked.state === 'wave1' && r.locked.door === 0 && r.locked.shown && /door locked/i.test(r.locked.text) && r.locked.bar === 'ff0a00', JSON.stringify(r.locked));
  check('locked message hides away from the door', r.lockedAway === false);
  check('wave 1 cleared: message gone, bar amber', r.unlocked.state === 'reach' && !r.unlocked.shown && r.unlocked.bar === 'ffa040', JSON.stringify(r.unlocked));
  check('stairs lead up onto the walkway', r.walkway[1] > 2.3 && r.walkway[2] < -26, JSON.stringify(r.walkway));
} finally {
  await browser.close();
  await server.close();
}
check('no console errors', errors.length === 0, errors.join(' | '));
console.log(fails ? `FLOW TEST: ${fails} failed` : 'FLOW TEST: PASS');
process.exitCode = fails ? 1 : 0;
