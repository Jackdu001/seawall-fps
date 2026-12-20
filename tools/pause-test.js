// M4 check: click to play, wait for drones to hum, press Esc, and check the hum fades and effects freeze.
// Then click to resume and check the hum comes back.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { CHROME_ARGS } from './chrome-args.js';

const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
let ok = true;
const check = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} ${info}`); if (!pass) ok = false; };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:5199/');
  await page.waitForFunction(() => window.__game && document.getElementById('screen'));
  await page.waitForTimeout(3000); // assets
  await page.click('#screen');
  await page.waitForFunction(() => window.__game.audio.ready, null, { timeout: 15000 });
  await page.waitForTimeout(4000); // drones arrive and hum
  const hum = () => page.evaluate(() => Math.max(0, ...window.__game.audio.hums.map((h) => h.g.gain.value)));
  const locked = await page.evaluate(() => !!document.pointerLockElement);
  check('mouse captured after clicking play', locked);
  const humPlaying = await hum();
  check('drone hum playing while the game runs', humPlaying > 0.01, `gain=${humPlaying.toFixed(3)}`);
  // A simulated Esc key does not reach Chrome's own mouse-release handling, so release it the way Esc does.
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForTimeout(2000);
  const shown = await page.evaluate(() => getComputedStyle(document.getElementById('screen')).display !== 'none' && document.body.innerText.includes('PAUSED'));
  check('pause screen shows after Esc', shown);
  const humPaused = await hum();
  check('hum fades while paused', humPaused < 0.005, `gain=${humPaused.toFixed(4)}`);
  const t1 = await page.evaluate(() => window.__game.game.time);
  await page.waitForTimeout(1000);
  const t2 = await page.evaluate(() => window.__game.game.time);
  check('game clock stops while paused', t1 === t2, `${t1.toFixed(2)} -> ${t2.toFixed(2)}`);
  await page.waitForTimeout(1500); // Chrome's cool-down before it allows the mouse to be captured again
  await page.click('#screen');
  await page.waitForTimeout(2500);
  const humBack = await hum();
  check('hum comes back after resuming', humBack > 0.01, `gain=${humBack.toFixed(3)}`);
  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); await server.close(); }
console.log(ok ? 'PAUSE TEST: PASS' : 'PAUSE TEST: FAIL');
process.exit(ok ? 0 : 1);
