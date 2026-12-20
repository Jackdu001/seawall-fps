// Feel-pass effects (plan section 2): tracer beams, muzzle flash with light, impact sparks,
// scorch decals, ejected heat shells, and drone explosions (fire, smoke, sparks, debris, light).
// All random numbers come from a seeded generator, so the same seed looks the same.
import * as THREE from 'three';
import { mulberry32 } from './rng.js';

const R = mulberry32(2718);
const rr = (a, b) => a + (b - a) * R();
const FLASH_TIME = 0.04; // seconds the muzzle flash lasts (step 9: was 0.05 at full strength)

function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Clumpy smoke: a few soft blobs instead of one smooth disc (the trailer check found a hard round black
// disc hanging after an explosion). Own seeded generator, so the effects' random sequence is unchanged.
function smokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = mulberry32(4242);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, d = r() * 30, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, rad = 18 + r() * 22;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.32)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.12)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  }
  // Fade the whole thing out towards the edge so no puff ever shows a rim.
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  edge.addColorStop(0, 'rgba(0,0,0,1)'); edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edge; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3 + (i % 2) * 0.3);
    const grd = g.createLinearGradient(0, 0, 60, 0);
    grd.addColorStop(0, 'rgba(255,250,220,1)'); grd.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(0, -7); g.lineTo(60, 0); g.lineTo(0, 7); g.fill();
  }
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 30);
  core.addColorStop(0, 'rgba(255,255,240,1)'); core.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = core; g.fillRect(-64, -64, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Fx {
  constructor(scene, viewScene, level) {
    this.scene = scene;
    this.view = viewScene;
    this.level = level;
    this.items = [];          // generic timed effects { update(dt) -> alive }
    // --- sparks: one Points cloud, updated on the CPU
    this.N = 700;
    const geo = new THREE.BufferGeometry();
    this.sp = { pos: new Float32Array(this.N * 3), col: new Float32Array(this.N * 3), vel: new Float32Array(this.N * 3), life: new Float32Array(this.N), max: new Float32Array(this.N), next: 0 };
    geo.setAttribute('position', new THREE.BufferAttribute(this.sp.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.sp.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkPts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, map: radialTexture([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.sparkPts.frustumCulled = false;
    this.sp.pos.fill(0); for (let i = 0; i < this.N; i++) this.sp.pos[i * 3 + 1] = -1000;
    scene.add(this.sparkPts);
    // --- textures and shared materials
    this.fireTex = radialTexture([[0, 'rgba(255,240,200,1)'], [0.35, 'rgba(255,150,50,0.85)'], [0.7, 'rgba(200,60,10,0.35)'], [1, 'rgba(120,20,0,0)']]);
    this.smokeTex = smokeTexture();
    this.scorchTex = radialTexture([[0, 'rgba(10,8,6,0.95)'], [0.45, 'rgba(15,12,10,0.7)'], [1, 'rgba(20,18,16,0)']]);
    this.scorchGeo = new THREE.PlaneGeometry(0.42, 0.42);
    this.scorches = [];
    // M4: effects reuse a fixed set of objects made here. Making and throwing away a material per shot
    // also threw away its compiled shader, so the next shot had to compile it again (a hitch per shot).
    const tracerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.93, 0.62).multiplyScalar(5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    // Tapered: thin at the rifle end (-Z after the turn), full width at the far end (+Z faces the target).
    const tracerGeo = new THREE.CylinderGeometry(0.022, 0.006, 1, 6, 1, true).rotateX(Math.PI / 2); // length 1, scaled per shot
    this.tracers = Array.from({ length: 8 }, () => {
      const m = new THREE.Mesh(tracerGeo, tracerMat.clone());
      m.visible = false; m.frustumCulled = false; m.userData.life = 0;
      scene.add(m);
      return m;
    });
    this.scorchMat = new THREE.MeshBasicMaterial({ map: this.scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.debrisGeo = new THREE.BoxGeometry(1, 1, 1); // scaled per piece
    // Fire/smoke sprites: a pool, each with its own material (opacity differs per puff).
    this.puffs = Array.from({ length: 220 }, () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, opacity: 0, fog: true }));
      sp.visible = false; sp.userData.busy = false;
      scene.add(sp);
      return sp;
    });
    this.puffNext = 0;
    // --- muzzle flash: a star sprite on the rifle (view scene) plus lights in both scenes
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: 0xffe0a0, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.flash.renderOrder = 10;
    this.flash.scale.setScalar(0.22);
    viewScene.add(this.flash);
    this.viewLight = new THREE.PointLight(0xffc070, 0, 1.2, 2);
    viewScene.add(this.viewLight);
    this.worldFlash = new THREE.PointLight(0xffc070, 0, 7, 2);
    scene.add(this.worldFlash);
    this.flashT = 0;
    // --- one shared explosion light (always present, so the shader light count never changes)
    this.boomLight = new THREE.PointLight(0xff7a2a, 0, 30, 1.6);
    scene.add(this.boomLight);
    this.boomT = 0;
    // --- ejected heat shells (view scene)
    this.shellGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.028, 8);
    this.shellMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.9, roughness: 0.3, emissive: 0xff5a10, emissiveIntensity: 0.6 });
  }

  // ---------------- shooting ----------------
  tracer(from, to) {
    // Use a free tracer, or the one closest to fading out.
    const m = this.tracers.reduce((a, b) => (b.userData.life < a.userData.life ? b : a));
    m.position.copy(from).lerp(to, 0.5);
    m.scale.set(1, 1, Math.max(0.01, from.distanceTo(to)));
    m.lookAt(to);
    m.userData.life = 0.09;
    m.material.opacity = 1;
    m.visible = true;
  }

  muzzle(viewPos, worldPos) {
    this.flash.position.copy(viewPos);
    this.flash.material.rotation = R() * Math.PI;
    this.flash.scale.setScalar(rr(0.07, 0.1)); // step 9: was 0.16 to 0.26, hid the rifle
    this.viewLight.position.copy(viewPos);
    this.worldFlash.position.copy(worldPos);
    this.flashT = FLASH_TIME;
  }

  shell(viewPos) {
    const m = new THREE.Mesh(this.shellGeo, this.shellMat);
    m.position.copy(viewPos).add(new THREE.Vector3(0.03, 0.04, 0.25));
    const v = new THREE.Vector3(rr(0.9, 1.4), rr(1.1, 1.6), rr(0.1, 0.4));
    const spin = new THREE.Vector3(rr(-20, 20), rr(-20, 20), rr(-20, 20));
    this.view.add(m);
    let life = 0.55;
    this.items.push((dt) => {
      life -= dt;
      v.y -= 9 * dt;
      m.position.addScaledVector(v, dt);
      m.rotation.x += spin.x * dt; m.rotation.y += spin.y * dt; m.rotation.z += spin.z * dt;
      if (life > 0) return true;
      this.view.remove(m);
      return false;
    });
  }

  sparks(p, normal, n = 14, speed = 6, color = [1.0, 0.75, 0.35]) {
    const s = this.sp;
    for (let k = 0; k < n; k++) {
      const i = s.next; s.next = (s.next + 1) % this.N;
      s.pos.set([p.x, p.y, p.z], i * 3);
      const d = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize();
      if (normal) d.addScaledVector(normal, 1.3).normalize();
      const sp = speed * rr(0.3, 1);
      s.vel.set([d.x * sp, d.y * sp + 1, d.z * sp], i * 3);
      s.life[i] = s.max[i] = rr(0.25, 0.6);
      s.col.set(color, i * 3);
    }
  }

  scorch(p, normal) {
    let m = this.scorches.length >= 48 ? this.scorches.shift() : null;
    if (!m) {
      m = new THREE.Mesh(this.scorchGeo, this.scorchMat);
      this.scene.add(m);
    }
    m.position.copy(p).addScaledVector(normal, 0.01);
    m.lookAt(p.clone().add(normal));
    m.rotateZ(R() * Math.PI * 2);
    m.scale.setScalar(rr(0.7, 1.3));
    this.scorches.push(m);
  }

  clearScorches() { for (const m of this.scorches) this.scene.remove(m); this.scorches = []; }

  // ---------------- explosions ----------------
  explosion(p, debrisMat) {
    this.sparks(p, null, 60, 11, [1.0, 0.6, 0.25]);
    this.boomLight.position.copy(p);
    this.boomT = 0.6;
    // fireballs
    for (let i = 0; i < 7; i++) this.puff(p, 'fire', rr(0.3, 0.6), rr(1.6, 3.2), new THREE.Vector3(rr(-2, 2), rr(0, 2.5), rr(-2, 2)), i * 0.03);
    // smoke
    for (let i = 0; i < 9; i++) this.puff(p, 'smoke', rr(1.6, 3.0), rr(2.5, 5), new THREE.Vector3(rr(-1, 1), rr(1.2, 2.6), rr(-1, 1)), 0.12 + i * 0.05);
    // spinning debris
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(this.debrisGeo, i % 3 ? debrisMat : this.shellMat);
      m.scale.set(rr(0.08, 0.3), rr(0.04, 0.12), rr(0.08, 0.25));
      m.position.copy(p);
      m.castShadow = true;
      const v = new THREE.Vector3(rr(-7, 7), rr(3, 9), rr(-7, 7));
      const spin = new THREE.Vector3(rr(-12, 12), rr(-12, 12), rr(-12, 12));
      this.scene.add(m);
      let life = 6, landed = false;
      this.items.push((dt) => {
        life -= dt;
        if (!landed) {
          v.y -= 18 * dt;
          m.position.addScaledVector(v, dt);
          m.rotation.x += spin.x * dt; m.rotation.y += spin.y * dt; m.rotation.z += spin.z * dt;
          const g = this.level.groundAt(m.position.x, m.position.z, 0.1, m.position.y + 0.3);
          if (m.position.y <= Math.max(g, -2.2) + 0.03) {
            m.position.y = Math.max(g, -2.2) + 0.03;
            if (Math.abs(v.y) < 2.5) landed = true; else { v.y *= -0.35; v.x *= 0.5; v.z *= 0.5; spin.multiplyScalar(0.5); }
          }
        }
        if (life > 0) return true;
        this.scene.remove(m);
        return false;
      });
    }
  }

  // A fire or smoke sprite that grows and fades. delay in seconds.
  puff(p, kind, life0, size, vel, delay = 0) {
    const fire = kind === 'fire';
    // Take a free sprite from the pool (if all are busy, the oldest one is taken over).
    let s = null;
    for (let n = 0; n < this.puffs.length && !s; n++) {
      const c = this.puffs[this.puffNext]; this.puffNext = (this.puffNext + 1) % this.puffs.length;
      if (!c.userData.busy) s = c;
    }
    if (!s) { s = this.puffs[this.puffNext]; this.puffNext = (this.puffNext + 1) % this.puffs.length; }
    const token = (s.userData.token = (s.userData.token || 0) + 1);
    s.userData.busy = true;
    const mat = s.material;
    mat.map = fire ? this.fireTex : this.smokeTex;
    mat.blending = fire ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.color.set(fire ? 0xffffff : 0x4a525e); // smoke: dark blue-grey that sits in the fog (was near-black 0x26282c)
    if (fire) mat.color.multiplyScalar(3);
    mat.rotation = R() * Math.PI * 2;
    mat.opacity = 0;
    s.position.copy(p);
    s.scale.setScalar(size * 0.3);
    s.visible = true;
    let t = -delay;
    this.items.push((dt) => {
      if (s.userData.token !== token) return false; // the sprite was taken over by a newer puff
      t += dt;
      if (t < 0) return true;
      const k = t / life0;
      s.position.addScaledVector(vel, dt);
      vel.multiplyScalar(Math.exp(-dt * (fire ? 3 : 0.8)));
      s.scale.setScalar(size * (0.3 + 0.9 * Math.sqrt(Math.min(1, k))));
      mat.opacity = fire ? Math.max(0, 1 - k) : Math.min(1, k * 5) * Math.max(0, 1 - k) * 0.7;
      mat.rotation += dt * 0.3;
      if (k < 1) return true;
      s.visible = false; s.userData.busy = false;
      return false;
    });
  }

  // Thin smoke column from a wreck on the deck.
  wreckSmoke(p) { this.puff(p, 'smoke', rr(2.2, 3.5), rr(1.2, 2.4), new THREE.Vector3(rr(-0.2, 0.2) + 0.5, rr(0.9, 1.5), rr(-0.2, 0.2))); }

  update(dt) {
    // muzzle flash and explosion light
    this.flashT = Math.max(0, this.flashT - dt);
    // Step 9 (shot-checker: flash far too big): smaller, dimmer, fades out over about 2 frames.
    const f = this.flashT / FLASH_TIME;
    this.flash.material.opacity = 0.85 * f;
    this.viewLight.intensity = f * 1.2;
    this.worldFlash.intensity = f * 7;
    this.boomT = Math.max(0, this.boomT - dt);
    this.boomLight.intensity = 260 * Math.pow(this.boomT / 0.6, 2);
    // sparks
    const s = this.sp;
    for (let i = 0; i < this.N; i++) {
      if (s.life[i] <= 0) continue;
      s.life[i] -= dt;
      const j = i * 3;
      s.vel[j + 1] -= 14 * dt;
      s.pos[j] += s.vel[j] * dt; s.pos[j + 1] += s.vel[j + 1] * dt; s.pos[j + 2] += s.vel[j + 2] * dt;
      const k = Math.max(0, s.life[i] / s.max[i]);
      s.col[j] *= 0.985; s.col[j + 1] *= 0.96; s.col[j + 2] *= 0.92;
      if (s.life[i] <= 0) { s.pos[j + 1] = -1000; s.col.fill(0, j, j + 3); }
      else if (k < 0.3) { s.col[j] *= 0.9; s.col[j + 1] *= 0.9; s.col[j + 2] *= 0.9; }
    }
    this.sparkPts.geometry.attributes.position.needsUpdate = true;
    this.sparkPts.geometry.attributes.color.needsUpdate = true;
    for (const m of this.tracers) {
      if (!m.visible) continue;
      m.userData.life -= dt;
      m.material.opacity = Math.max(0, m.userData.life / 0.09);
      if (m.userData.life <= 0) m.visible = false;
    }
    this.items = this.items.filter((fn) => fn(dt));
  }

  // Compile and draw every effect once before play starts (called once after loading, behind the
  // start screen), so the first shot, explosion or smoke puff does not stall a frame. On Windows,
  // Chrome finishes some shader work only on the first real draw, so compiling alone is not enough.
  prewarm(renderer, camera, viewCamera, drawFrame) {
    const ahead = new THREE.Vector3(0, 0, -4).applyMatrix4(camera.matrixWorld);
    const shown = [...this.tracers, ...this.puffs.slice(0, 2)];
    shown.forEach((o) => { o.visible = true; o.position.copy(ahead); });
    this.tracers.forEach((m) => { m.material.opacity = 0.01; });
    const fireOne = this.puffs[0];
    fireOne.material.map = this.fireTex; fireOne.material.blending = THREE.AdditiveBlending; fireOne.material.opacity = 0.01;
    this.puffs[1].material.opacity = 0.01;
    const tmp = [new THREE.Mesh(this.scorchGeo, this.scorchMat), new THREE.Mesh(this.debrisGeo, this.shellMat), new THREE.Mesh(this.shellGeo, this.shellMat)];
    tmp.forEach((m) => { m.position.copy(ahead); m.scale.setScalar(0.01); this.scene.add(m); });
    const viewShell = new THREE.Mesh(this.shellGeo, this.shellMat); // shells fly in the rifle's own scene (other lights)
    viewShell.position.set(0, 0, -1);
    this.view.add(viewShell);
    this.flash.material.opacity = 0.01;
    this.sparks(ahead, null, 4, 0.1);
    renderer.compile(this.scene, camera);
    renderer.compile(this.view, viewCamera);
    drawFrame();
    tmp.forEach((m) => this.scene.remove(m));
    this.view.remove(viewShell);
    this.flash.material.opacity = 0;
    fireOne.material.map = this.smokeTex; fireOne.material.blending = THREE.NormalBlending;
    [...this.tracers, ...this.puffs].forEach((o) => { o.visible = false; o.material.opacity = 0; });
    this.sp.life.fill(0); for (let i = 0; i < this.N; i++) this.sp.pos[i * 3 + 1] = -1000;
    this.sp.col.fill(0); this.sp.next = 0;
    this.sparkPts.geometry.attributes.position.needsUpdate = true;
    this.sparkPts.geometry.attributes.color.needsUpdate = true;
  }
}
