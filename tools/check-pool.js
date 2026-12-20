// Plan 5.1 pool check: every category has >= 1 file and every file is
// 48 kHz, stereo, 16-bit WAV with real sound in it. Also reports the peak level.
// Run from the project folder: node tools/check-pool.js
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const NEED = ['rifle_shot', 'rifle_reload', 'shell_tink', 'footstep_metal', 'footstep_concrete', 'impact_metal',
  'impact_concrete', 'enemy_hit', 'enemy_death', 'explosion', 'rotor_hum_loop', 'ambience_loop'];
const pool = JSON.parse(readFileSync('audio/pool/pool.json', 'utf8'));
let bad = 0;

for (const cat of NEED) {
  if (!(pool[cat]?.length >= 1)) { console.log(`BAD  category ${cat} has no files`); bad++; }
}
for (const files of Object.values(pool)) {
  for (const f of files) {
    const p = `audio/pool/${f}`;
    if (!existsSync(p)) { console.log(`BAD  ${f} missing`); bad++; continue; }
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', p]).toString());
    const s = info.streams[0];
    const d = Number(info.format.duration);
    // astats prints to stderr
    const st = spawnSync('ffmpeg', ['-v', 'info', '-i', p, '-af', 'astats=measure_overall=Peak_level:measure_perchannel=none', '-f', 'null', '-'], { encoding: 'utf8' });
    const peak = st.stderr.match(/Peak level dB:\s*(-?[\d.]+|-inf)/)?.[1] ?? 'n/a';
    const ok = Number(s.sample_rate) === 48000 && s.channels === 2 && s.codec_name === 'pcm_s16le' && d > 0.05 && peak !== '-inf' && peak !== 'n/a';
    if (!ok) bad++;
    console.log(`${ok ? 'OK ' : 'BAD'}  ${f.padEnd(26)} ${s.sample_rate} Hz ${s.channels} ch ${s.codec_name}  ${d.toFixed(2).padStart(6)} s  peak ${peak} dB`);
  }
}
console.log(bad ? `POOL CHECK: ${bad} problem(s)` : 'POOL CHECK: PASS');
process.exitCode = bad ? 1 : 0;
