// Seawall FPS: entry point. Sets up three.js, the game objects, input and the main loop.
import * as THREE from 'three';
import { rng } from './rng.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { Drones } from './drones.js';
import { Rifle } from './weapon.js';
import { Hud } from './hud.js';
import { Game } from './game.js';
import { assets, loadAll, pbr } from './assets.js';
import { Env, makeWet, puddleTexture } from './env.js';
import { applyProps, makeDroneFactory } from './props.js';
import { addMarkings, containerCodes } from './decals.js';
import { ViewModel } from './viewmodel.js';
import { makeComposer } from './post.js';

const params = new URLSearchParams(location.search);
const MODE = params.has('trailer') ? 'trailer' : params.has('autotest') ? 'autotest' : 'play';
rng.reseed(Number(params.get('seed') || 7));

// ---------- renderer, scene, camera ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); // plan section 5: capped at 1
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft was removed in this three.js version
renderer.info.autoReset = false;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 900);
scene.add(camera);

const hud = new Hud(document.body);
hud.showScreen('start');
hud.el('prompt').textContent = 'Loading 0%';
await loadAll((f) => { hud.el('prompt').textContent = `Loading ${Math.round(f * 100)}%`; });

// ---------- look: sky, fog, sea, rain, mist, lights (M2) ----------
const env = new Env(renderer, scene, assets.hdr);
const mats = {
  deck: makeWet(pbr('concrete_floor_worn_001', { color: 0xa4abb4 }, 4), puddleTexture()),
  wall: pbr('concrete_wall_008', { color: 0x9aa1aa }, 3),
  building: pbr('concrete_wall_008', { color: 0x8f97a1 }, 4),
  steel: pbr('metal_plate', { color: 0x9aa2ab, metalness: 0.75 }, 2),
  grate: pbr('metal_grate_rusty', { color: 0x9aa2ab, metalness: 0.6 }, 1.5),
  rust: pbr('rusty_metal_02', { color: 0x9a9a9a, metalness: 0.6 }, 2),
  door: pbr('painted_metal_shutter', { color: 0xb8a060, metalness: 0.5 }, 6),
};

// ---------- game objects ----------
const level = new Level(scene, mats);
scene.remove(level.sea); // the Env sea replaces the gray one
const placedProps = applyProps(scene, level, assets.models, env);
addMarkings(scene, level);
containerCodes(scene, placedProps.containers);
// Floodlights (one of them casts shadows; the moon is the other shadow light) and warm work lamps.
env.flood(-27, -24, 11, -14, -30, { shadow: true, poleMat: mats.rust });
env.flood(28.5, -44, 11, 16, -48, { poleMat: mats.rust });
env.flood(-27, -76, 11, -14, -72, { poleMat: mats.rust });
env.flood(28.5, -92, 11, 14, -92, { poleMat: mats.rust });
env.flood(0, -107.4, 8.6, 0, -100, { intensity: 260 });
env.workLamp(-11.2, 2.4, -14.7);
env.workLamp(9, 2.4, -21.3);
env.workLamp(-16, 4.9, -68.7);
env.workLamp(12, 4.9, -82.7);
env.workLamp(-4, 2.4, -78.7);

const player = new Player(camera, level);
const drones = new Drones(scene, level, makeDroneFactory(assets.models.drone));
const rifle = new Rifle(camera, level, drones);
const game = new Game({ level, player, drones, rifle, hud });
const view = new ViewModel(assets.models.rifle, env.envMap);
const post = makeComposer(renderer, scene, camera, view.scene, view.camera);
hud.el('prompt').textContent = 'Click to play';

// Simple tracer beam (M3 adds muzzle flash, sparks, scorch decals).
const tracers = [];
const tracerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 0.7).multiplyScalar(4), transparent: true });
function addTracer(from, to) {
  const len = from.distanceTo(to);
  const geo = new THREE.CylinderGeometry(0.012, 0.012, len, 5, 1, true);
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, tracerMat.clone());
  m.position.copy(from).lerp(to, 0.5);
  m.lookAt(to);
  scene.add(m);
  tracers.push({ m, life: 0.06 });
}
rifle.events.onFire = (origin, dir, hit) => {
  // Start the beam at the rifle muzzle (bottom right of the view), not the eye.
  // The rifle is drawn with its own camera; map its muzzle into the world camera's view.
  const muzzle = view.muzzleView().applyMatrix4(camera.matrixWorld);
  addTracer(muzzle, hit.point);
  if (hit.drone) hud.hitMarker();
};

// ---------- input ----------
const keys = {};
const canvas = renderer.domElement;
let locked = false;
function updateMoveInput() {
  player.input.f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  player.input.r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  player.input.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
}
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') player.input.jump = true;
  if (e.code === 'KeyR') rifle.reload();
  if (e.code === 'F3') { e.preventDefault(); showDebug = !showDebug; if (!showDebug) hud.debug(null); }
  updateMoveInput();
});
addEventListener('keyup', (e) => { keys[e.code] = false; updateMoveInput(); });
addEventListener('mousedown', (e) => { if (e.button === 0 && locked) rifle.trigger = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) rifle.trigger = false; });
addEventListener('mousemove', (e) => { if (locked) player.look(e.movementX * 0.0022, e.movementY * 0.0022); });
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked) { rifle.trigger = false; for (const k in keys) keys[k] = false; updateMoveInput(); }
  if (!locked && (game.state === 'wave1' || game.state === 'reach' || game.state === 'wave2')) { paused = true; hud.showScreen('paused'); }
});
document.getElementById('screen').addEventListener('click', () => {
  if (MODE !== 'play') return;
  if (game.state === 'start' || game.state === 'win' || game.state === 'lose') game.begin();
  paused = false;
  hud.hideScreen();
  canvas.requestPointerLock();
});
game.onStateChange = (s) => {
  if (s === 'win' || s === 'lose') { document.exitPointerLock?.(); hud.showScreen(s); }
};
addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  view.resize(camera.aspect);
  post.setSize(window.innerWidth, window.innerHeight);
});

// ---------- GPU check (plan 6.3) and F3 debug overlay ----------
const gl = renderer.getContext();
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
console.log('[GPU]', gpu);
let showDebug = false, paused = false;
const frameTimes = [];

// ---------- main loop ----------
// step(dt) advances the whole simulation by dt seconds and renders one frame.
function step(dt) {
  if (!paused) {
    player.update(dt);
    rifle.update(dt, player.alive && game.state !== 'win');
    drones.update(dt, player);
    game.update(dt);
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.life -= dt;
    t.m.material.opacity = Math.max(0, t.life / 0.06);
    if (t.life <= 0) { scene.remove(t.m); t.m.geometry.dispose(); tracers.splice(i, 1); }
  }
  hud.update(dt, player, rifle);
  view.update(dt, player, rifle);
  env.update(dt, camera);
  renderer.info.reset();
  post.render(env.time);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  frameTimes.push(now - last);
  if (frameTimes.length > 120) frameTimes.shift();
  last = now;
  step(dt);
  if (showDebug) {
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    hud.debug(`GPU: ${gpu}\n${avg.toFixed(2)} ms  (${(1000 / avg).toFixed(0)} fps)\nstate: ${game.state}  drones: ${drones.alive.length}\npos: ${player.pos.x.toFixed(1)}, ${player.pos.y.toFixed(1)}, ${player.pos.z.toFixed(1)}\ndraw calls: ${renderer.info.render.calls}  tris: ${renderer.info.render.triangles}`);
  }
}

if (MODE === 'play') {
  hud.showScreen('start');
  renderer.setAnimationLoop(frame);
}

// Handles for test scripts (autotest and trailer modes are added in step 6 / step 12).
window.__game = { game, player, drones, rifle, level, hud, camera, scene, renderer, step, gpu, MODE, frameTimes, env, view, post };
