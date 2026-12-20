// The trailer's scripted timeline (plan section 10): 7 shots, 1,500 frames at 60 fps = 25 s.
// Every camera move and action is keyed by frame number. Each shot has:
//   start, frames      where it sits on the frame counter
//   setup(T, g)        runs once on the shot's first frame (place the player, the drones, the HUD)
//   frame(T, g, k, f)  runs before every frame of the shot (k = frame within the shot, f = trailer frame)
// T is the helper object from src/trailer.js; g holds the game objects.
//
// Planned sounds (check 1 in plan 10.5 compares the log with these):
//   FIRE_FRAMES      one rifle_shot and one shell_tink each
//   RELOADS          rifle_reload (the 14th shot of the firefight empties the magazine)
//   KILLS            one enemy_death and two explosion layers each
//   AT_LEAST_ONCE    categories whose count depends on hits and misses; each must appear at least once
import * as THREE from 'three';

export const FPS = 60;
export const FRAMES = 1500;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t) => t * t * (3 - 2 * t);
const lerpV = (a, b, t) => a.clone().lerp(b, t);
// Caption opacity: fade in and out over 12 frames inside [from, to).
const capA = (k, from, to) => (k < from || k >= to ? 0 : Math.min(1, (k - from) / 12, (to - k) / 12));

// Firefight (shot 4): 14 shots, 7 frames apart, empty the magazine (ammo set to 14) and start the
// reload; 6 more after it ends (1.6 s = 96 frames).
const FIGHT = 660;
const FIGHT_FIRE = [...Array(14)].map((_, i) => FIGHT + 10 + i * 7).concat([...Array(6)].map((_, i) => FIGHT + 202 + i * 7));
const BLAST = 900, BLAST_SHOT = BLAST + 30;
export const FIRE_FRAMES = [...FIGHT_FIRE, BLAST_SHOT];
export const RELOADS = 1;
export const KILLS = 1;
export const AT_LEAST_ONCE = ['footstep_metal', 'footstep_concrete', 'drone_shot', 'enemy_hit', 'impact_metal'];
export const EXPECTED = {
  rifle_shot: FIRE_FRAMES.length, shell_tink: FIRE_FRAMES.length, rifle_reload: RELOADS,
  enemy_death: KILLS, explosion: KILLS * 2,
};

// Wave 1's drones wait far up the dock, out of the way, until a shot needs them.
function parkDrones(T, g) {
  g.drones.alive.forEach((d, i) => T.pin(d, v(-12 + i * 8, 7 + (i % 2) * 2, -96)));
}

export const SHOTS = [
  { // 1. Slow push-in over the misty dock at dusk: cranes and dishes in fog, beacons, caption.
    name: 'dock', start: 0, frames: 240,
    setup(T, g) {
      T.showWorld(false, false);
      T.place([24, 2.4, -27], 0.06, -0.04); // where shot 2 starts walking
      parkDrones(T, g);
      const a = v(27, 8.5, -8), b = v(24.5, 6.2, -22), la = v(-6, 4, -72), lb = v(-9, 3.2, -78);
      T.after = () => { const t = ease(Math.min(1, (T.frame - 0) / 239)); T.freeCam(lerpV(a, b, t), lerpV(la, lb, t)); };
    },
    frame(T, g, k) {
      T.fade(Math.max(0, 1 - k / 30));
      T.caption('/// OFFSHORE RELAY 07', capA(k, 30, 225));
    },
  },
  { // 2. First-person walk along the wet walkway, rifle visible, HUD on, "Clear the approach".
    name: 'walk', start: 240, frames: 210,
    setup(T, g) {
      T.fade(0); T.caption('', 0);
      T.showWorld(true, true);
      T.place([24, 2.4, -27], 0.06, -0.04);
      parkDrones(T, g);
    },
    frame(T, g, k) { g.player.input.f = 1; g.player.yaw = 0.06 + Math.sin(k / 70) * 0.05; },
  },
  { // 3. Red drones rise out of the fog toward the camera, rotors glowing.
    name: 'rise', start: 450, frames: 210,
    setup(T, g) {
      T.place([-6, 0, -30], 0.04, 0.12);
      const ds = g.drones.alive;
      const paths = [[v(-16, 2.3, -82), v(-12, 6.4, -50)], [v(-6, 2.3, -88), v(-6.5, 4.6, -47)], [v(4, 2.3, -80), v(0.5, 7.2, -51)]];
      paths.forEach(([a], i) => T.pin(ds[i], a));
      T.pin(ds[3], v(-20, 9, -100));
      T.after = () => {
        const k = T.frame - 450;
        paths.forEach(([a, b], i) => { const t = ease(Math.min(1, Math.max(0, (k - i * 14) / 190))); ds[i].pos.copy(lerpV(a, b, t)); });
      };
    },
    frame(T, g, k) { T.caption('/// HOSTILES INBOUND', capA(k, 20, 200)); },
  },
  { // 4. Firefight: tracers, sparks, muzzle flashes, drones firing back, one reload mid-fight.
    name: 'fight', start: FIGHT, frames: 240,
    setup(T, g) {
      T.caption('', 0);
      T.place([-6, 0, -30], 0.04, 0.12);
      g.rifle.ammo = 14; g.rifle.reloading = 0;
      const ds = g.drones.alive;
      const homes = [v(-12, 6.4, -50), v(-6.5, 4.6, -47), v(0.5, 7.2, -51)];
      ds.slice(0, 3).forEach((d, i) => { T.pin(d, homes[i]); d.health = 1e6; d.fireIn = 0.25 + i * 0.55; });
      T.after = () => {
        const k = T.frame - FIGHT;
        ds.slice(0, 3).forEach((d, i) => d.pos.copy(homes[i]).add(v(Math.sin(k / 30 + i * 2) * 2.2, Math.sin(k / 23 + i) * 0.8, 0)));
      };
    },
    frame(T, g, k, f) {
      const ds = g.drones.alive;
      const target = ds[k < 100 ? 1 : k < 200 ? 0 : 2];
      T.aimAt(target.pos, k === 0 ? 1 : 0.35);
      if (FIGHT_FIRE.includes(f)) { T.aimAt(target.pos, 1); T.fire(); }
    },
  },
  { // 5. A drone explodes close up: fire, smoke, debris; the wreck hits the deck.
    name: 'blast', start: BLAST, frames: 210,
    setup(T, g) {
      T.place([-2, 0, -30], 0, 0.12);
      const ds = g.drones.alive;
      ds.forEach((d) => T.pin(d, v(-20, 9, -100)));
      const d = ds[1];
      T.pin(d, v(-2.8, 3.7, -39.5));
      d.health = 1;
      T.blastDrone = d;
    },
    frame(T, g, k, f) {
      const d = T.blastDrone;
      if (k < 40) T.aimAt(d.pos, k === 0 ? 1 : 0.4);
      if (f === BLAST_SHOT) { T.aimAt(d.pos, 1); T.fire(); }
      if (k > 40) g.player.pitch += (0.02 - g.player.pitch) * 0.03; // follow the wreck down
    },
  },
  { // 6. The uplink door opens, the objective changes to "Defend the uplink", more drones arrive.
    name: 'door', start: 1110, frames: 210,
    setup(T, g) {
      g.drones.clear();
      g.game.setState('reach');
      T.place([0, 0, -94], 0, 0.27);
      T.wave2 = null;
    },
    frame(T, g, k) {
      g.player.input.f = g.player.pos.z > -99.6 ? 1 : 0;
      if (!T.wave2 && g.game.state === 'wave2') {
        const ds = g.drones.alive;
        const paths = [[v(-9, 16, -122), v(-6.5, 5.6, -104)], [v(1, 18, -126), v(1, 6.8, -105)], [v(10, 15, -121), v(7, 5.0, -103.5)]];
        ds.forEach((d, i) => T.pin(d, paths[i % 3][0]));
        const k0 = k;
        T.wave2 = true;
        T.after = () => {
          const kk = T.frame - 1110 - k0;
          ds.forEach((d, i) => { const [a, b] = paths[i % 3]; d.pos.copy(lerpV(a, b, ease(Math.min(1, Math.max(0, (kk - i * 10) / 150))))); });
        };
      }
      T.caption('/// HOLD THE SIGNAL', capA(k, 60, 200));
      T.fade(Math.max(0, (k - 195) / 15));
    },
  },
  { // 7. Title card: the cracked-steel title word on a misty dark background.
    name: 'title', start: 1320, frames: 180,
    setup(T, g) {
      T.caption('', 0);
      g.drones.clear();
      g.player.input.f = 0;
      T.showWorld(false, false); // no rifle ghost or its glints under the title
      g.hud.showScreen('start');
      g.hud.el('prompt').textContent = '';
      g.hud.el('help').textContent = '';
      g.hud.el('screen').style.background = 'radial-gradient(ellipse at 50% 45%, rgba(20,30,46,.55), rgba(3,5,9,.92) 75%)';
      T.after = () => { const k = T.frame - 1320; T.freeCam(v(0, 14 + k * 0.004, 30 - k * 0.02), v(0, 12, 120)); };
    },
    frame(T, g, k) { T.fade(Math.max(0, 1 - k / 20)); },
  },
];
