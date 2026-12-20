// Steps 14 and 15 (plan 10.4 and 10.5): the automatic trailer checks. Exit code 0 = all PASS.
//   node tools/trailer-check.js picture   check A (frame count, fps, size, length) and check B (every frame
//                                         in order: SSIM against its own PNG >= 0.97); extracts every 30th
//                                         frame to trailer_check/ for the shot-checker (check C)
//   node tools/trailer-check.js sound     sound checks 1 to 4 (log, file, sync, level) on trailer.mp4
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { EXPECTED, AT_LEAST_ONCE, FRAMES, FPS } from '../trailer/timeline.js';

const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
// Run ffmpeg and return what it reports (it writes its reports to stderr).
const ffmpegErr = (args) => spawnSync('ffmpeg', args, { encoding: 'utf8', maxBuffer: 1 << 28 }).stderr;
const results = [];
const check = (ok, name, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`); };
const probe = (file, extra) => JSON.parse(run('ffprobe', ['-v', 'error', ...extra, '-of', 'json', file]));
mkdirSync('trailer_check', { recursive: true });
const mode = process.argv[2];

if (mode === 'picture') {
  const pngs = readdirSync('trailer_frames').filter((f) => /^\d{5}\.png$/.test(f)).length;
  check(pngs === FRAMES, `${FRAMES} PNGs in trailer_frames/`, `${pngs}`);
  // Check A: count, fps, size, length.
  const s = probe('trailer_video.mp4', ['-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,r_frame_rate,width,height,duration']).streams[0];
  check(+s.nb_read_frames === pngs, 'A: video frame count equals the PNG count', `${s.nb_read_frames} vs ${pngs}`);
  check(s.r_frame_rate === '60/1', 'A: 60 fps', s.r_frame_rate);
  check(s.width === 1920 && s.height === 1080, 'A: 1920x1080', `${s.width}x${s.height}`);
  check(Math.abs(+s.duration - FRAMES / FPS) < 0.02, 'A: 25 s long', `${(+s.duration).toFixed(3)} s`);
  // Check B: every frame against the PNG with the same number, in order.
  ffmpegErr(['-v', 'error', '-i', 'trailer_video.mp4', '-framerate', '60', '-i', 'trailer_frames/%05d.png',
    '-lavfi', '[0:v][1:v]ssim=stats_file=trailer_check/ssim.log', '-f', 'null', '-']);
  const ssim = readFileSync('trailer_check/ssim.log', 'utf8').trim().split('\n').map((l) => ({ n: +l.match(/n:(\d+)/)[1], all: +l.match(/All:([\d.]+)/)[1] }));
  const low = ssim.filter((x) => x.all < 0.97);
  const worst = ssim.reduce((a, b) => (b.all < a.all ? b : a));
  check(ssim.length === FRAMES && low.length === 0, 'B: every frame matches its own PNG (SSIM >= 0.97)',
    `${ssim.length} frames compared, lowest ${worst.all.toFixed(4)} at frame ${worst.n}${low.length ? `, ${low.length} low: ${low.slice(0, 5).map((x) => x.n).join(',')}` : ''}`);
  // For check C: every 30th frame (50 pictures) out of the stitched video.
  mkdirSync('trailer_check/frames', { recursive: true });
  ffmpegErr(['-y', '-v', 'error', '-i', 'trailer_video.mp4', '-vf', "select='not(mod(n\\,30))'", '-fps_mode', 'vfr', 'trailer_check/frames/v%03d.png']);
  console.log(`check C: ${readdirSync('trailer_check/frames').length} frames in trailer_check/frames/ for the shot-checker`);
}

if (mode === 'sound') {
  // 1. Log check.
  const log = JSON.parse(readFileSync('trailer_sound_events.json', 'utf8'));
  const summary = JSON.parse(readFileSync('trailer_check/mix_summary.json', 'utf8'));
  check(log.length > 0, '1: sound log not empty', `${log.length} events`);
  check(log.every((e) => e.frame >= 0 && e.frame < FRAMES), '1: every frame number in 0..1499');
  const missing = log.filter((e) => !existsSync(`audio/pool/${e.file}`));
  check(missing.length === 0, '1: every logged file exists in audio/pool/', missing.length ? missing[0].file : '');
  const count = {}; for (const e of log) count[e.sound] = (count[e.sound] || 0) + 1;
  for (const [k, n] of Object.entries(EXPECTED)) {
    const got = count[k] || 0, cap = summary.dropped[k] || 0;
    check(got === n, `1: ${k} count as planned in timeline.js`, `${got} logged, ${n} planned, ${cap} dropped by the cap`);
  }
  for (const k of AT_LEAST_ONCE) check((count[k] || 0) >= 1, `1: ${k} heard at least once`, `${count[k] || 0}`);
  // 2. File check.
  const p = probe('trailer.mp4', ['-count_frames', '-show_entries', 'stream=codec_type,nb_read_frames,r_frame_rate,width,height:format=duration']);
  const vs = p.streams.filter((x) => x.codec_type === 'video'), as = p.streams.filter((x) => x.codec_type === 'audio');
  check(vs.length === 1 && vs[0].width === 1920 && vs[0].height === 1080, '2: 1920x1080');
  check(vs[0].r_frame_rate === '60/1', '2: 60 fps', vs[0].r_frame_rate);
  check(+vs[0].nb_read_frames === FRAMES, '2: exactly 1,500 video frames', vs[0].nb_read_frames);
  check(as.length === 1, '2: one audio stream', `${as.length}`);
  check(Math.abs(+p.format.duration - 25) <= 0.05, '2: 25 s (+/- 0.05)', `${(+p.format.duration).toFixed(3)} s`);
  // 3. Sync check on the effects alone: the 5 loudest onsets, each within 2 frames of a logged shot or explosion.
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', 'trailer_sfx.wav', '-ac', '1', '-ar', '48000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  const smp = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
  const W = 480; // 10 ms
  const rms = [];
  for (let i = 0; i + W <= smp.length; i += W) { let s = 0; for (let j = 0; j < W; j++) s += smp[i + j] * smp[i + j]; rms.push(Math.sqrt(s / W)); }
  const onsets = rms.map((r, i) => ({ t: i * 0.01, rise: r - Math.max(...rms.slice(Math.max(0, i - 3), i), 0) })).sort((a, b) => b.rise - a.rise);
  const top = [];
  for (const o of onsets) { if (top.every((x) => Math.abs(x.t - o.t) > 0.1)) top.push(o); if (top.length === 5) break; }
  const marks = log.filter((e) => /rifle_shot|explosion|drone_shot/.test(e.sound)).map((e) => e.frame / FPS);
  for (const o of top.sort((a, b) => a.t - b.t)) {
    const near = marks.reduce((a, m) => Math.min(a, Math.abs(m - o.t)), Infinity);
    check(near <= 2 / FPS + 0.01, `3: loud onset at ${o.t.toFixed(2)} s sits on a logged shot/explosion`, `${(near * 1000).toFixed(0)} ms away`);
  }
  ffmpegErr(['-y', '-v', 'error', '-i', 'trailer_sfx.wav', '-filter_complex', 'showwavespic=s=1920x300:split_channels=1', '-frames:v', '1', 'trailer_check/sfx_waveform.png']);
  // 4. Level check.
  const loud = (f) => {
    const t = ffmpegErr(['-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
    const sum = t.slice(t.lastIndexOf('Summary:'));
    return { I: +sum.match(/I:\s+(-?[\d.]+) LUFS/)[1], peak: +sum.match(/Peak:\s+(-?[\d.]+|-inf) dBFS/)[1] };
  };
  const sfx = loud('trailer_sfx.wav'), mus = loud('trailer_music.wav'), mix = loud('trailer_audio.wav');
  console.log(`      effects ${sfx.I} LUFS, music ${mus.I} LUFS, mix ${mix.I} LUFS, mix true peak ${mix.peak} dBTP`);
  check(sfx.I - mus.I >= 6, '4: effects at least 6 LU above the music', `${(sfx.I - mus.I).toFixed(1)} LU`);
  check(mix.peak <= -1, '4: mix true peak at or below -1 dBTP', `${mix.peak}`);
  check(mix.I >= -16 && mix.I <= -12, '4: mix loudness between -16 and -12 LUFS', `${mix.I}`);
}

const ok = results.length > 0 && results.every(Boolean);
console.log(ok ? `ALL PASS (${results.length} checks)` : `FAILED: ${results.filter((r) => !r).length} of ${results.length}`);
process.exit(ok ? 0 : 1);
