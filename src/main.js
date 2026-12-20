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
import { Fx } from './fx.js';
import { Audio } from './audio.js';
import { AutoTest } from './autotest.js';
import { Trailer } from './trailer.js';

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
// The Env sea replaces the gray one. It sits in level.group, not in the scene, so scene.remove() left it
// in place: two seas at y = -2.2 z-fought and flashed (Jack, step 9 round 4). Take it out of its parent.
level.sea.removeFromParent();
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

// ---------- feel: effects and sound (M3) ----------
const fx = new Fx(scene, view.scene, level);
// M4: compile every shader now, while the start screen shows, instead of mid-game (first shot,
// first explosion, first drone). A throwaway drone is added just for this, then removed.
{
  const readyText = hud.el('prompt').textContent;
  hud.el('prompt').textContent = 'Getting ready...';
  const warmDrone = drones.makeMesh();
  camera.updateMatrixWorld();
  warmDrone.position.set(0, 0, -8).applyMatrix4(camera.matrixWorld); // drawn for one hidden frame only
  scene.add(warmDrone);
  // Upload every texture to the graphics card now; otherwise each uploads the first time it comes
  // into view, which stalls that frame.
  const seen = new Set();
  for (const root of [scene, view.scene]) root.traverse((o) => {
    for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) {
      if (v && v.isTexture && !seen.has(v)) { seen.add(v); renderer.initTexture(v); }
    }
  });
  if (scene.environment) renderer.initTexture(scene.environment);
  // Compile in parallel (the browser can build several shaders at once), then draw the effects once.
  const tw = performance.now();
  await Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(view.scene, view.camera)]);
  fx.prewarm(renderer, camera, view.camera, () => post.render(0));
  console.log(`[warm-up] ${Math.round(performance.now() - tw)} ms`);
  scene.remove(warmDrone);
  hud.el('prompt').textContent = readyText;
}
const audio = new Audio();
const listener = () => ({ pos: camera.position, yaw: player.yaw });
const T = () => game.time;
const _mv = new THREE.Vector3();
rifle.events.onFire = (origin, dir, hit) => {
  // The rifle is drawn with its own camera; map its muzzle into the world camera's space.
  const mView = view.muzzleView(_mv);
  // Step 9 round 2: the rifle camera (58 deg) and the world camera (72 deg) differ, so the same point
  // shows in different places on screen. Find the screen spot of the muzzle in the rifle view and put the
  // tracer start on that ray, 1.2 m out (the rifle is drawn on top, so the beam comes out of the tip).
  const ndc = mView.clone().project(view.camera);
  const muzzle = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(camera).sub(camera.position).normalize()
    .multiplyScalar(1.2).add(camera.position);
  fx.tracer(muzzle, hit.point);
  fx.muzzle(mView, muzzle);
  fx.shell(mView);
  audio.play('rifle_shot', {}, T());
  audio.play('shell_tink', { delay: 0.32 }, T());
  if (hit.drone) {
    hud.hitMarker();
  } else if (hit.kind !== 'none' && hit.normal) {
    fx.sparks(hit.point, hit.normal, 12, 5);
    fx.scorch(hit.point, hit.normal);
    audio.play(hit.kind === 'metal' ? 'impact_metal' : 'impact_concrete', { at: hit.point, listener: listener(), gain: 0.8 }, T());
  }
};
rifle.events.onReloadStart = () => audio.play('rifle_reload', {}, T());
drones.events.onHit = (d, p) => {
  fx.sparks(p || d.pos, null, 10, 6, [1, 0.85, 0.6]);
  audio.play('enemy_hit', { at: d.pos, listener: listener() }, T());
};
const prevKill = drones.events.onKill;
drones.events.onKill = (d) => {
  prevKill?.(d);
  fx.explosion(d.pos.clone(), d.mesh.userData.debrisMat || fx.shellMat);
  audio.play('enemy_death', { at: d.pos, listener: listener() }, T());
  audio.play('explosion', { at: d.pos, listener: listener() }, T());
  // Deeper second layer (same sound slowed down) so the blast has a low thump.
  audio.play('explosion', { at: d.pos, listener: listener(), rate: 0.6, gain: 0.75, delay: 0.03 }, T());
};
drones.events.onShoot = (d, from) => audio.play('drone_shot', { at: from, listener: listener(), gain: 0.9 }, T());
drones.events.onBoltHit = (b, kind, p) => {
  if (kind === 'player') return;
  fx.sparks(p, null, 8, 4, [1, 0.4, 0.15]);
  audio.play(kind === 'metal' ? 'impact_metal' : 'impact_concrete', { at: p, listener: listener(), gain: 0.5 }, T());
};
drones.events.onWreckSmoke = (p) => fx.wreckSmoke(p);
drones.events.onWreckLand = (p, onDeck) => { if (onDeck) { fx.sparks(p, new THREE.Vector3(0, 1, 0), 20, 5); audio.play('impact_metal', { at: p, listener: listener(), gain: 1.2, rate: 0.7 }, T()); } };
player.onStep = (kind) => audio.play(kind === 'metal' ? 'footstep_metal' : 'footstep_concrete', {}, T());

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
  audio.start(); // Chrome allows sound only after this click
  if (game.state === 'start' || game.state === 'win' || game.state === 'lose') { game.begin(); fx.clearScorches(); }
  paused = false;
  hud.hideScreen();
  canvas.requestPointerLock()?.catch?.(() => {}); // a refusal is handled by pointerlockerror
});
// Chrome refuses to capture the mouse for about a second after Esc. If that happens on "Click to resume",
// stay paused instead of running the game with no mouse control.
document.addEventListener('pointerlockerror', () => {
  if (game.state === 'wave1' || game.state === 'reach' || game.state === 'wave2') { paused = true; hud.showScreen('paused'); }
});
game.onStateChange = (s) => {
  if (s === 'win' || s === 'lose') { document.exitPointerLock?.(); hud.showScreen(s); if (audio.ready) audio.silenceHums(); }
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
let showDebug = false, paused = false, humsQuiet = false;
const hooks = { afterSim: null };
const frameTimes = [];

// ---------- main loop ----------
// step(dt) advances the whole simulation by dt seconds and renders one frame.
function step(dt) {
  autotest?.update(dt); // ?autotest=1: the robot's hands on the controls (no-op unless walking)
  if (!paused) {
    player.update(dt);
    rifle.update(dt, player.alive && game.state !== 'win');
    drones.update(dt, player);
    game.update(dt);
  }
  hooks.afterSim?.(); // ?trailer=1: scripted camera and drone moves for this frame
  if (!paused) fx.update(dt); // effects freeze with the game when paused
  if (paused) { if (audio.ready && !humsQuiet) { audio.silenceHums(); humsQuiet = true; } } // M4: hum went on while paused
  else if (game.state !== 'win' && game.state !== 'lose') { audio.updateHums(drones.list, listener()); humsQuiet = false; }
  hud.update(dt, player, rifle);
  view.update(dt, player, rifle);
  env.update(dt, camera);
  renderer.info.reset();
  post.render(env.time);
}

let last = performance.now();
function frame(now) {
  // Clamp to 0..0.05 s. After a long pause (like the shader warm-up) Chrome can hand the first frame a
  // timestamp from before 'last', and a negative step ran timers backwards (M4 bug: stuck glare at start).
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  frameTimes.push(Math.max(0, now - last));
  autotest?.onFrame(Math.max(0, now - last));
  if (frameTimes.length > 120) frameTimes.shift();
  last = now;
  step(dt);
  if (showDebug) {
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    hud.debug(`GPU: ${gpu}\n${avg.toFixed(2)} ms  (${(1000 / avg).toFixed(0)} fps)\nstate: ${game.state}  drones: ${drones.alive.length}\npos: ${player.pos.x.toFixed(1)}, ${player.pos.y.toFixed(1)}, ${player.pos.z.toFixed(1)}\ndraw calls: ${renderer.info.render.calls}  tris: ${renderer.info.render.triangles}`);
  }
}

// ?autotest=1 (plan 7.1): skip the start screen and pointer lock; tools/shots.js drives the game.
// setLoop(false) stops the real frame loop so the camera spots can step time by hand.
const setLoop = (on) => { last = performance.now(); renderer.setAnimationLoop(on ? frame : null); };
const autotest = MODE === 'autotest' ? new AutoTest({ game, player, drones, rifle, level, hud, camera, step, setLoop, fx }) : null;

if (MODE === 'play') {
  hud.showScreen('start');
  renderer.setAnimationLoop(frame);
}
if (MODE === 'autotest') {
  hud.hideScreen();
  game.begin();
  setLoop(true);
}
// ?trailer=1 (plan 10.2): no frame loop, no live sound. tools/trailer-render.js calls
// window.trailerStep() once per frame and screenshots the result.
let trailer = null;
if (MODE === 'trailer') {
  await audio.loadList();
  hud.hideScreen();
  game.begin();
  trailer = new Trailer({ game, player, drones, rifle, level, hud, camera, step, fx, audio, view, hooks });
  window.trailerStep = (start) => trailer.stepTo(start);
}

// Handles for test scripts.
window.__game = { game, player, drones, rifle, level, hud, camera, scene, renderer, step, gpu, MODE, frameTimes, env, view, post, fx, audio, autotest, trailer };
