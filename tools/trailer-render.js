// Step 12 (plan 10.2): render the trailer frame by frame.
//   node tools/trailer-render.js                 all 1,500 frames -> trailer_frames/00001.png ... 01500.png
//                                                 plus trailer_sound_events.json (the sound log)
//   node tools/trailer-render.js --preview 0,300  only those frames -> shots_quick/trailer_preview/ (for checking shots)
// Restart-safe: frames already in trailer_frames/ are skipped (the game fast-forwards to the first
// missing one; the simulation is the same every run, so the result is identical).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHROME_ARGS } from './chrome-args.js';

const FRAMES = 1500;
const args = process.argv.slice(2);
const pi = args.indexOf('--preview');
const preview = pi >= 0 ? args[pi + 1].split(',').map(Number).sort((a, b) => a - b) : null;
const out = preview ? 'shots_quick/trailer_preview' : 'trailer_frames';
mkdirSync(out, { recursive: true });
const name = (f) => join(out, `${String(f + 1).padStart(5, '0')}.png`);

const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: CHROME_ARGS });
const errors = [];
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`page error: ${e}`));
  await page.goto('http://localhost:5198/?trailer=1');
  await page.waitForFunction(() => window.trailerStep, null, { timeout: 120000 });
  console.log('GPU:', await page.evaluate(() => window.__game.gpu));
  const t0 = Date.now();
  if (preview) {
    for (const f of preview) {
      await page.evaluate((f) => window.trailerStep(f), f);
      await page.screenshot({ path: name(f) });
      console.log(name(f));
    }
  } else {
    let first = 0;
    while (first < FRAMES && existsSync(name(first))) first++;
    if (first > 0) console.log(`resuming at frame ${first} (${first} frames already saved)`);
    for (let f = first; f < FRAMES; f++) {
      const r = await page.evaluate((s) => window.trailerStep(s), f === first ? f : null);
      if (r.frame !== f) throw new Error(`frame mismatch: wanted ${f}, game made ${r.frame}`);
      await page.screenshot({ path: name(f) });
      if (f % 100 === 0) console.log(`frame ${f} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
    const log = await page.evaluate(() => window.__soundLog);
    writeFileSync('trailer_sound_events.json', JSON.stringify(log, null, 1));
    console.log(`sound log: ${log.length} events -> trailer_sound_events.json`);
  }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (e) {
  errors.push(String(e.stack || e)); code = 1;
} finally {
  await browser.close();
  await server.close();
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no console errors');
process.exit(errors.length ? 1 : code);
