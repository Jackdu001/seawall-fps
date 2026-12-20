// ?trailer=1 mode (plan 10.2). No live audio, no real time: window.trailerStep() advances the whole
// game exactly 1/60 s and renders one frame, so tools/trailer-render.js can screenshot every frame.
// The shots themselves (camera, actions, captions) come from trailer/timeline.js, keyed by frame.
// Every sound the game would play is pushed to window.__soundLog with its frame number instead.
import * as THREE from 'three';
import { CFG } from './config.js';
import { SHOTS, FRAMES } from '../trailer/timeline.js';

export const DT = 1 / 60;

export class Trailer {
  constructor(g) {
    this.g = g; // { game, player, drones, rifle, level, hud, camera, step, fx, audio, view, hooks }
    this.frame = 0; // the next frame to make; frame 0 is saved as trailer_frames/00001.png
    this.log = [];
    window.__soundLog = this.log;
    g.audio.onLog = (e) => this.log.push({ frame: this.frame + Math.round(e.delay * 60), sound: e.sound, file: e.file, volume: e.volume, pan: e.pan, rate: e.rate });
    // CSS fades run on the real clock; switch them off so every frame looks the same on every run.
    document.body.classList.add('trailer');
    document.head.insertAdjacentHTML('beforeend', '<style>body.trailer * { transition: none !important; animation: none !important; }</style>');
    document.body.insertAdjacentHTML('beforeend', '<div id="fade" style="position:fixed;inset:0;background:#000;pointer-events:none;opacity:1;z-index:50"></div>');
    this.fadeEl = document.getElementById('fade');
    this.captionEl = document.getElementById('caption');
    this.after = null;     // per-frame camera / drone overrides, run after the game has moved
    g.hooks.afterSim = () => {
      this.after?.();
      // A drone bolt passing right by the camera fills the screen with a flat orange smear: hide it there.
      const cam = g.camera.position;
      for (const b of g.drones.bolts) b.mesh.visible = b.mesh.position.distanceTo(cam) > 4;
    };
    this.shot = null;
  }

  // ---------- helpers for the timeline ----------
  place(pos, yaw, pitch) {
    const p = this.g.player;
    p.pos.set(...pos); p.vel.set(0, 0, 0); p.yaw = yaw; p.pitch = pitch; p.eyeLag = 0;
    p.input.f = 0; p.input.r = 0; p.input.sprint = false;
    p.updateCamera();
  }
  aimAt(target, k = 1) {
    const e = this.g.camera.position, p = this.g.player;
    const yaw = Math.atan2(-(target.x - e.x), -(target.z - e.z));
    const pitch = Math.atan2(target.y - e.y, Math.hypot(target.x - e.x, target.z - e.z));
    let dy = yaw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    p.yaw += dy * k; p.pitch += (pitch - p.pitch) * k;
  }
  freeCam(pos, look) { const c = this.g.camera; c.position.copy(pos); c.lookAt(look); }
  pin(d, at) { d.pos.copy(at); d.vel.set(0, 0, 0); d.target.copy(at); d.pinned = true; d.fireIn = 999; d.strafe = 0; }
  fire() { const r = this.g.rifle; r.cooldown = 0; r.trigger = true; }
  showWorld(hudOn, rifleOn) { this.g.hud.setHudVisible(hudOn); this.g.view.scene.visible = rifleOn; }
  caption(text, a) { this.captionEl.textContent = text || ''; this.captionEl.style.opacity = text ? a : 0; }
  fade(a) { this.fadeEl.style.opacity = a; }

  // ---------- one frame ----------
  // trailerStep() makes frame this.frame. trailerStep(n) first fast-forwards (same simulation, same
  // results) until frame n is next, so a render that stopped partway can restart at n.
  stepTo(start) {
    if (start != null) while (this.frame < start) this.one();
    if (this.frame >= FRAMES) return { frame: this.frame, done: true };
    const f = this.frame;
    this.one();
    return { frame: f, done: this.frame >= FRAMES };
  }
  one() {
    const f = this.frame;
    const shot = SHOTS.find((s) => f >= s.start && f < s.start + s.frames);
    if (shot !== this.shot) { this.shot = shot; this.after = null; shot.setup(this, this.g); }
    this.g.rifle.trigger = false;
    shot.frame?.(this, this.g, f - shot.start, f);
    this.g.step(DT);
    this.g.rifle.trigger = false;
    if (this.g.player.health < 60) this.g.player.health = 60; // the camera never dies mid-trailer
    this.frame++;
  }
}

export { CFG, THREE };
