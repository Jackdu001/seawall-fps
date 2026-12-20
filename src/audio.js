// Live game sound with the Web Audio API, from the same pool the trailer uses (plan 5.1).
// Starts on the "Click to play" click (Chrome blocks audio before a user gesture).
// Every play() is reported to onPlay, so the trailer can log exact sound times later (step 12).
import * as THREE from 'three';
import { mulberry32 } from './rng.js';

const BASE = '/audio/pool/';
// How fast each sound fades with distance (default 0.07). Explosions carry much further.
const FALLOFF = { explosion: 0.015, enemy_death: 0.03 };
const VOL = {
  rifle_shot: 0.55, drone_shot: 0.5, rifle_reload: 0.7, shell_tink: 0.16, footstep_metal: 0.32, footstep_concrete: 0.3,
  impact_metal: 0.45, impact_concrete: 0.45, enemy_hit: 0.55, enemy_death: 0.9, explosion: 1.3, rotor_hum_loop: 0.35, ambience_loop: 0.45,
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.buffers = {};   // category -> [AudioBuffer]
    this.files = {};     // category -> [file name]
    this.ready = false;
    this.rand = mulberry32(31337); // variant choice, separate from the game RNG
    this.last = {};      // avoid the same variant twice in a row
    this.onPlay = null;  // (category, file, gameTime) for the trailer sound log
    this.hums = [];
    this.muted = false;
    this.logOnly = false; // trailer mode (plan 10.2): play nothing, report each sound to onLog instead
    this.onLog = null;    // ({ sound, file, volume, pan, rate, delay })
  }

  // Trailer mode: only the file lists are needed (no AudioContext, no decoding).
  async loadList() {
    this.files = await (await fetch(BASE + 'pool.json')).json();
    this.logOnly = true;
  }

  // Load and decode everything. Needs a user gesture first for the context to run.
  async start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') await this.ctx.resume(); return; }
    this.ctx = new AudioContext({ sampleRate: 48000 });
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    // A gentle limiter so stacked explosions don't clip.
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
    this.master.connect(comp).connect(this.ctx.destination);
    const pool = await (await fetch(BASE + 'pool.json')).json();
    const jobs = [];
    for (const [cat, files] of Object.entries(pool)) {
      this.files[cat] = files;
      this.buffers[cat] = [];
      files.forEach((f, i) => jobs.push(fetch(BASE + f).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).then((buf) => { this.buffers[cat][i] = buf; })));
    }
    await Promise.all(jobs);
    this.ready = true;
    this.startAmbience();
  }

  pick(cat) {
    const list = this.files[cat];
    if (!list || !list.length) return -1;
    let i = Math.floor(this.rand() * list.length);
    if (list.length > 1 && i === this.last[cat]) i = (i + 1) % list.length;
    this.last[cat] = i;
    return i;
  }

  // Play one variant of a category. opts: { at: Vector3 (world position), listener: {pos, yaw}, gain, rate, delay }
  play(cat, opts = {}, gameTime = 0) {
    if (this.logOnly) return this.log(cat, opts);
    if (!this.ready || this.muted) return;
    const i = this.pick(cat);
    if (i < 0) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.buffers[cat][i];
    src.playbackRate.value = (opts.rate ?? 1) * (0.96 + this.rand() * 0.08);
    const g = ctx.createGain();
    let gain = (VOL[cat] ?? 0.5) * (opts.gain ?? 1);
    let node = src;
    if (opts.at && opts.listener) {
      // Simple distance fade and left/right pan relative to where the player looks.
      const L = opts.listener;
      const dx = opts.at.x - L.pos.x, dz = opts.at.z - L.pos.z, dy = opts.at.y - L.pos.y;
      const dist = Math.hypot(dx, dy, dz);
      gain *= 1 / (1 + Math.max(0, dist - 2) * (FALLOFF[cat] ?? 0.07));
      const right = new THREE.Vector2(Math.cos(L.yaw), -Math.sin(L.yaw));
      const pan = ctx.createStereoPanner();
      pan.pan.value = THREE.MathUtils.clamp((dx * right.x + dz * right.y) / Math.max(dist, 1), -0.85, 0.85);
      node.connect(pan); node = pan;
    }
    g.gain.value = gain;
    node.connect(g).connect(this.master);
    src.start(ctx.currentTime + (opts.delay ?? 0));
    this.onPlay?.(cat, this.files[cat][i], gameTime + (opts.delay ?? 0));
  }

  // Same variant choice, volume and pan maths as play(), but written to the trailer's sound log.
  log(cat, opts) {
    const i = this.pick(cat);
    if (i < 0) return;
    const rate = (opts.rate ?? 1) * (0.96 + this.rand() * 0.08);
    let gain = (VOL[cat] ?? 0.5) * (opts.gain ?? 1), pan = 0;
    if (opts.at && opts.listener) {
      const L = opts.listener;
      const dx = opts.at.x - L.pos.x, dz = opts.at.z - L.pos.z, dy = opts.at.y - L.pos.y;
      const dist = Math.hypot(dx, dy, dz);
      gain *= 1 / (1 + Math.max(0, dist - 2) * (FALLOFF[cat] ?? 0.07));
      pan = THREE.MathUtils.clamp((dx * Math.cos(L.yaw) + dz * -Math.sin(L.yaw)) / Math.max(dist, 1), -0.85, 0.85);
    }
    this.onLog?.({ sound: cat, file: this.files[cat][i], volume: +Math.min(1, gain).toFixed(4), pan: +pan.toFixed(3), rate: +rate.toFixed(4), delay: opts.delay ?? 0 });
  }

  startAmbience() {
    const buf = this.buffers.ambience_loop?.[0];
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const g = this.ctx.createGain(); g.gain.value = VOL.ambience_loop;
    src.connect(g).connect(this.master);
    src.start();
    this.ambience = { src, g };
  }

  // Rotor hum loops follow the three nearest live drones; volume by distance.
  updateHums(drones, listener) {
    if (!this.ready) return;
    const ctx = this.ctx;
    while (this.hums.length < 3) {
      const src = ctx.createBufferSource();
      src.buffer = this.buffers.rotor_hum_loop[this.hums.length % this.buffers.rotor_hum_loop.length];
      src.loop = true;
      const g = ctx.createGain(); g.gain.value = 0;
      const pan = ctx.createStereoPanner();
      src.connect(pan).connect(g).connect(this.master);
      src.start(ctx.currentTime + this.hums.length * 0.37);
      src.playbackRate.value = 0.94 + this.hums.length * 0.05;
      this.hums.push({ src, g, pan });
    }
    const near = drones.filter((d) => d.alive).map((d) => ({ d, dist: d.pos.distanceTo(listener.pos) })).sort((a, b) => a.dist - b.dist);
    const right = new THREE.Vector2(Math.cos(listener.yaw), -Math.sin(listener.yaw));
    this.hums.forEach((h, i) => {
      const n = near[i];
      const target = n && !this.muted ? VOL.rotor_hum_loop / (1 + Math.max(0, n.dist - 3) * 0.12) : 0;
      h.g.gain.setTargetAtTime(target, ctx.currentTime, 0.15);
      if (n) {
        const dx = n.d.pos.x - listener.pos.x, dz = n.d.pos.z - listener.pos.z;
        h.pan.pan.setTargetAtTime(THREE.MathUtils.clamp((dx * right.x + dz * right.y) / Math.max(n.dist, 1), -0.8, 0.8), ctx.currentTime, 0.1);
      }
    });
  }

  silenceHums() { for (const h of this.hums) h.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); }
}
