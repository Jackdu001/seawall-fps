// Step 13 (plan 10.3): turn the trailer's sound log into the soundtrack file.
//   node trailer/mix.js [--music-db -12] [--master-db 0]
// Reads trailer_sound_events.json (written by tools/trailer-render.js) and writes, all 25.000 s, 48 kHz stereo:
//   trailer_sfx.wav     the sound effects alone (for the sync check)
//   trailer_music.wav   the launch music alone, at its mix level and fades (for the level check)
//   trailer_audio.wav   effects + ambience and rotor-hum beds + music, limited so nothing clips
// The FFmpeg filter graphs go to trailer_check/*.txt and run with -/filter_complex (the newer name for -filter_complex_script)
// (avoids Windows' command-length limit). The picture is not touched here.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { FPS } from './timeline.js';

const arg = (name, def) => { const i = process.argv.indexOf(name); return i >= 0 ? Number(process.argv[i + 1]) : def; };
const MUSIC_DB = arg('--music-db', -9);    // music level (plan: about 12 dB under the effects; -9 still leaves them 7 LU above it)
const MASTER_DB = arg('--master-db', 4);   // with the limiter, brings the mix into -16 to -12 LUFS (level check)
const BED_DB = -18;                         // ambience and rotor hum under everything
const LEN = 25;
const POOL = 'audio/pool/';
const db = (d) => Math.pow(10, d / 20).toFixed(4);
mkdirSync('trailer_check', { recursive: true });

// ---------- the log, with the cap: at most 6 of the same sound starting within 0.1 s (6 frames) ----------
const log = JSON.parse(readFileSync('trailer_sound_events.json', 'utf8')).sort((a, b) => a.frame - b.frame);
const kept = [], dropped = {};
for (const e of log) {
  const recent = kept.filter((k) => k.sound === e.sound && e.frame - k.frame < 6).length;
  if (recent >= 6) { dropped[e.sound] = (dropped[e.sound] || 0) + 1; continue; }
  kept.push(e);
}
const nDropped = Object.values(dropped).reduce((a, b) => a + b, 0);
console.log(`sound log: ${log.length} events, ${kept.length} kept, ${nDropped} dropped by the cap ${JSON.stringify(dropped)}`);

// ---------- effects graph: one input per event ----------
// (Plan 10.3 says one input per file with asplit for repeats, but that graph stalled FFmpeg 8 for good
// at about 19 s of output, twice. One input per event is the same mix and finishes in seconds.)
const lines = [];
kept.forEach((e, j) => {
  const a = (e.pan + 1) * Math.PI / 4, L = Math.cos(a) * Math.SQRT2, R = Math.sin(a) * Math.SQRT2; // equal power, 1/1 at centre
  const ms = Math.round((e.frame / FPS) * 1000);
  lines.push(`[${j}:a]asetrate=${Math.round(48000 * e.rate)},aresample=48000,volume=${e.volume},pan=stereo|c0=${L.toFixed(4)}*c0|c1=${R.toFixed(4)}*c1,adelay=${ms}:all=1[e${j}];`);
});
lines.push(`${kept.map((_, j) => `[e${j}]`).join('')}amix=inputs=${kept.length}:normalize=0:duration=longest[sfx]`);
const sfxGraph = lines.join('\n');
const sfxInputs = kept.flatMap((e) => ['-i', POOL + e.file]);
const nFx = kept.length;

function ffmpeg(inputs, graph, outLabel, out, name) {
  const script = `trailer_check/${name}.txt`;
  writeFileSync(script, graph);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-/filter_complex', script, '-map', `[${outLabel}]`, '-t', String(LEN), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', out], { stdio: 'inherit' });
  console.log(`wrote ${out}`);
}
const end = `atrim=0:${LEN},apad=whole_dur=${LEN},asetpts=N/SR/TB`; // exactly 25 s, and the padding ends

// 1. effects alone
ffmpeg(sfxInputs, `${sfxGraph};\n[sfx]${end}[out]`, 'out', 'trailer_sfx.wav', 'mix_sfx');

// 2. music alone, at its mix level: 1 s fade-in, 2 s fade-out
const musicChain = `atrim=0:${LEN},asetpts=N/SR/TB,volume=${db(MUSIC_DB)},afade=t=in:d=1,afade=t=out:st=${LEN - 2}:d=2`;
ffmpeg(['-i', 'audio/music/launch.wav'], `[0:a]${musicChain},${end}[out]`, 'out', 'trailer_music.wav', 'mix_music');

// 3. full mix: effects + beds + music, then the limiter
// Rotor hum only while drones are on screen (shots 3 to 6: frames 450 to 1320), faded at both ends.
const humFrom = 450 / FPS, humTo = 1320 / FPS;
const full = `${sfxGraph};
[${nFx}:a]atrim=0:${LEN},asetpts=N/SR/TB,volume=${db(BED_DB)},afade=t=in:d=1.5,afade=t=out:st=${LEN - 2}:d=2[amb];
[${nFx + 1}:a]aloop=loop=-1:size=240000,atrim=0:${(humTo - humFrom).toFixed(3)},asetpts=N/SR/TB,volume=${db(BED_DB)},afade=t=in:d=0.6,afade=t=out:st=${(humTo - humFrom - 0.6).toFixed(3)}:d=0.6,adelay=${Math.round(humFrom * 1000)}:all=1[hum];
[${nFx + 2}:a]${musicChain}[mus];
[sfx][amb][hum][mus]amix=inputs=4:normalize=0:duration=longest,volume=${db(MASTER_DB)},alimiter=limit=0.75:level=0,${end}[out]`;
// No -stream_loop inputs: an endless input stalled FFmpeg near the end. The ambience (61 s) and the music
// (161 s) are longer than the trailer; the 5 s rotor hum is looped inside the graph with aloop.
ffmpeg([...sfxInputs, '-i', POOL + 'ambience_loop_01.wav', '-i', POOL + 'rotor_hum_loop_01.wav',
  '-i', 'audio/music/launch.wav'], full, 'out', 'trailer_audio.wav', 'mix_full');

writeFileSync('trailer_check/mix_summary.json', JSON.stringify({ events: log.length, kept: kept.length, dropped, musicDb: MUSIC_DB, masterDb: MASTER_DB, bedDb: BED_DB }, null, 1));
