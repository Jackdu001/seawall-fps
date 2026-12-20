// Seawall FPS: entry point. Sets up three.js, the game objects, input and the main loop.
import * as THREE from 'three';
import { rng } from './rng.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { Drones } from './drones.js';
import { Rifle } from './weapon.js';
import { Hud } from './hud.js';
import { Game } from './game.js';

const params = new URLSearchParams(location.search);
const MODE = params.has('trailer') ? 'trailer' : params.has('autotest') ? 'autotest' : 'play';
rng.reseed(Number(params.get('seed') || 7));

// ---------- renderer, scene, camera ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); // plan section 5: capped at 1
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b2a3d);
scene.fog = new THREE.FogExp2(0x22324a, 0.012);
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 900);
scene.add(camera);

// Gray-box lighting (M2 replaces this with the dusk HDRI, floodlights and beacons).
scene.add(new THREE.HemisphereLight(0x8fb0d8, 0x1a1e24, 1.4));
const moon = new THREE.DirectionalLight(0xbcd4ff, 1.6);
moon.position.set(-30, 60, 20);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 200 });
moon.target.position.set(0, 0, -60);
scene.add(moon, moon.target);

// ---------- game objects ----------
const level = new Level(scene);
const player = new Player(camera, level);
const drones = new Drones(scene, level);
const rifle = new Rifle(camera, level, drones);
const hud = new Hud(document.body);
const game = new Game({ level, player, drones, rifle, hud });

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
  const muzzle = new THREE.Vector3(0.22, -0.2, -0.7).applyMatrix4(camera.matrixWorld);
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
  renderer.render(scene, camera);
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
window.__game = { game, player, drones, rifle, level, hud, camera, scene, renderer, step, gpu, MODE, frameTimes };
