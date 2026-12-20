// Builds audio/pool/ from the raw downloads (plan 5.1):
// every clip -> WAV, 48 kHz, stereo, 16-bit, leading silence trimmed so it starts on its first sample.
// Also builds a 60 s+ ambience loop (rain + wind + sea waves) and writes audio/pool/LIST.md + pool.json.
// Run from the project folder: node tools/build-pool.js
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const RAW = 'downloads/sfx';
const POOL = 'audio/pool';
const TRIM = 'silenceremove=start_periods=1:start_threshold=-50dB';
const FMT = ['-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le'];

const SRC = {
  kenneySci: { author: 'Kenney', licence: 'CC0', page: 'https://opengameart.org/content/sci-fi-sounds', pack: 'Sci-Fi Sounds' },
  kenneyDigital: { author: 'Kenney', licence: 'CC0', page: 'https://opengameart.org/content/63-digital-sound-effects-lasers-phasers-space-etc', pack: '63 Digital sound effects' },
  rpg: { author: 'artisticdude', licence: 'CC0', page: 'https://opengameart.org/content/rpg-sound-pack', pack: 'RPG Sound Pack' },
  bfh: { author: 'rubberduck', licence: 'CC0', page: 'https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx', pack: '75 CC0 breaking / falling / hit sfx' },
  stepsMetal: { author: 'congusbongus, derived from "fboots on aluminum ladder 01" by Eelke (https://freesound.org/people/Eelke/sounds/462598/)', licence: 'CC BY 3.0', page: 'https://opengameart.org/content/footsteps-on-different-surfaces', pack: 'Footsteps on different surfaces (metal)' },
  stepsConcrete: { author: 'congusbongus, derived from "footstep-concrete.wav" by swuing (http://www.freesound.org/people/swuing/sounds/38873/)', licence: 'CC BY 3.0', page: 'https://opengameart.org/content/footsteps-on-different-surfaces', pack: 'Footsteps on different surfaces (boots)' },
  nenad: { author: 'NenadSimic', licence: 'CC0', page: 'https://opengameart.org/content/muffled-distant-explosion', pack: 'Muffled Distant Explosion' },
  rain: { author: 'Ogrebane', licence: 'CC0', page: 'https://opengameart.org/content/rain-gutter-loop', pack: 'Rain in the Gutter Loop' },
  wind: { author: 'SketchMan3', licence: 'CC0', page: 'https://opengameart.org/content/wind-whoosh-loop', pack: 'wind whoosh loop' },
  waves1: { author: 'qubodup (from transitking, Freesound 11505)', licence: 'CC0', page: 'https://opengameart.org/content/water-waves', pack: 'Water Waves' },
  waves2: { author: 'qubodup (from jasinski, Freesound 18363)', licence: 'CC0', page: 'https://opengameart.org/content/beach-ocean-waves', pack: 'Beach Ocean Waves' },
};

const K = `${RAW}/sci-fi_sounds/Audio`;
const D = `${RAW}/Digital_SFX_Set`;
const R = `${RAW}/rpg_sound_pack/RPG Sound Pack/inventory`;
const B = `${RAW}/75-cc0-breaking-falling-hit-sfx/sfx_breaking_and_falling`;
const F = `${RAW}/footsteps-on-different-surfaces/footsteps_0/footsteps`;

// category -> [description, [[sourceKey, file], ...]]
const CATS = {
  rifle_shot: ['Energy rifle shot', [0, 1, 2, 3].map((i) => ['kenneySci', `${K}/laserLarge_00${i}.ogg`])],
  drone_shot: ['Drone bolt shot', [0, 1, 2, 3].map((i) => ['kenneySci', `${K}/laserRetro_00${i}.ogg`])],
  rifle_reload: ['Rifle reload (energy cell out / in)', [['kenneySci', `${K}/forceField_000.ogg`], ['kenneySci', `${K}/doorOpen_000.ogg`], ['kenneySci', `${K}/doorClose_000.ogg`]]],
  shell_tink: ['Spent heat shell hitting the deck (metal tink)', [['rpg', `${R}/metal-small1.wav`], ['rpg', `${R}/metal-small2.wav`], ['rpg', `${R}/metal-small3.wav`], ['rpg', `${R}/coin.wav`]]],
  footstep_metal: ['Player footstep on metal', [0, 1, 2, 3].map((i) => ['stepsMetal', `${F}/metal/${i}.ogg`])],
  footstep_concrete: ['Player footstep on concrete', [0, 1, 2, 3].map((i) => ['stepsConcrete', `${F}/boots/${i}.ogg`])],
  impact_metal: ['Bullet impact on metal', [0, 1, 2, 3].map((i) => ['kenneySci', `${K}/impactMetal_00${i}.ogg`])],
  impact_concrete: ['Bullet impact on concrete', [['bfh', `${B}/bfh1_rock_hit_01.ogg`], ['bfh', `${B}/bfh1_hit_01.ogg`], ['bfh', `${B}/bfh1_hit_02.ogg`], ['bfh', `${B}/bfh1_hit_03.ogg`]]],
  enemy_hit: ['Hit on a drone (metal clang)', [1, 2, 3, 4].map((i) => ['bfh', `${B}/bfh1_metal_hit_0${i}.ogg`])],
  enemy_death: ['Drone power-down whine', [['kenneyDigital', `${D}/phaserDown1.mp3`], ['kenneyDigital', `${D}/phaserDown2.mp3`], ['kenneyDigital', `${D}/phaserDown3.mp3`], ['kenneyDigital', `${D}/lowDown.mp3`]]],
  explosion: ['Explosion', [['kenneySci', `${K}/explosionCrunch_000.ogg`], ['kenneySci', `${K}/explosionCrunch_001.ogg`], ['kenneySci', `${K}/lowFrequency_explosion_000.ogg`], ['nenad', `${RAW}/muffled-distant-explosion/NenadSimic_-_Muffled_Distant_Explosion.wav`]]],
  rotor_hum_loop: ['Drone rotor hum (loop)', [['kenneySci', `${K}/spaceEngineSmall_000.ogg`], ['kenneySci', `${K}/engineCircular_000.ogg`]]],
};

const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

rmSync(POOL, { recursive: true, force: true });
mkdirSync(POOL, { recursive: true });
const pool = {};
const rows = [];

for (const [cat, [desc, list]] of Object.entries(CATS)) {
  pool[cat] = [];
  list.forEach(([key, src], i) => {
    if (!existsSync(src)) throw new Error(`missing source ${src}`);
    const out = `${cat}_${String(i + 1).padStart(2, '0')}.wav`;
    ff(['-i', src, '-af', TRIM, ...FMT, join(POOL, out)]);
    pool[cat].push(out);
    const s = SRC[key];
    rows.push(`| ${out} | ${desc} | ${s.pack}: ${src.split('/').pop()} | ${s.page} | ${s.author} | ${s.licence} |`);
  });
}

// Ambience: rain loop (full length) + wind loop underneath + sea waves placed through it.
const rainSrc = `${RAW}/rain-gutter-loop/rain-gutter-loop_0.mp3`;
const windSrc = `${RAW}/wind-whoosh-loop/wind_woosh_loop.ogg`;
const waveSrcs = [1, 2, 3, 4].flatMap((i) => [
  `${RAW}/water-waves/wave_0${i}_cc0-11505__transitking__wavesound.flac`,
  `${RAW}/beach-ocean-waves/wave_0${i}_cc0-18363__jasinski__alkaibeach.flac`,
]);
const L = dur(rainSrc);
const args = ['-i', rainSrc, '-stream_loop', '-1', '-i', windSrc, ...waveSrcs.flatMap((w) => ['-i', w])];
let fc = `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.9[r];[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${L.toFixed(3)},volume=0.5[w];`;
const mixIn = ['[r]', '[w]'];
waveSrcs.forEach((_, i) => {
  const t = Math.round((2 + i * ((L - 9) / waveSrcs.length)) * 1000); // spread waves evenly, none crossing the loop seam
  fc += `[${i + 2}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.55,adelay=${t}:all=1[v${i}];`;
  mixIn.push(`[v${i}]`);
});
fc += `${mixIn.join('')}amix=inputs=${mixIn.length}:normalize=0:duration=first,atrim=0:${L.toFixed(3)},alimiter=limit=0.89:level=0[out]`; // level=0: without it alimiter re-raises the output to 0 dBFS
ff([...args, '-filter_complex', fc, '-map', '[out]', ...FMT, join(POOL, 'ambience_loop_01.wav')]);
pool.ambience_loop = ['ambience_loop_01.wav'];
rows.push(`| ambience_loop_01.wav | Background ambience loop (${L.toFixed(1)} s): rain + wind + sea waves, mixed by tools/build-pool.js | rain: ${SRC.rain.pack}; wind: ${SRC.wind.pack}; waves: ${SRC.waves1.pack} + ${SRC.waves2.pack} | ${SRC.rain.page} ; ${SRC.wind.page} ; ${SRC.waves1.page} ; ${SRC.waves2.page} | ${SRC.rain.author}; ${SRC.wind.author}; ${SRC.waves1.author}; ${SRC.waves2.author} | CC0 |`);

writeFileSync(join(POOL, 'pool.json'), JSON.stringify(pool, null, 2));
writeFileSync(join(POOL, 'LIST.md'), `# Sound pool

All files: WAV, 48 kHz, stereo, 16-bit, leading silence trimmed (\`${TRIM}\`). Built by \`node tools/build-pool.js\` from the raw downloads in \`downloads/sfx/\` (not committed).

| File | What it is | Original | Source page | Author | Licence |
|---|---|---|---|---|---|
${rows.join('\n')}
`);
console.log(`built ${rows.length} files in ${POOL}`);
