// ?autotest=1 mode (plan 7.1). No start screen, no pointer lock (Playwright can't lock the mouse).
// tools/shots.js (`npm run shots`) drives it in two parts:
//  1. spot(name): 6 preset camera spots that copy the reference framings. At each: let the scene run
//     1 s, fire one shot, then hold for the capture. The frame loop is stopped here and time is
//     stepped by hand, so every capture lands on the same moment each run.
//  2. startWalk(): a scripted walk-and-shoot route through the dock, run by the real frame loop.
//     It walks with real movement and collisions (no teleports), shoots drones in sight, and logs
//     stuck spots, collision leaks, drone behaviour, frame times and any errors.
import * as THREE from 'three';
import { CFG } from './config.js';
import { rng } from './rng.js';

const tmpBox = new THREE.Box3();

const DT = 1 / 60;

// Walk route (x, z on the deck). South to north: across to the east stairs, up onto the walkway,
// back down, through the container lanes, to the uplink door. Gaps checked against level.js colliders.
const ROUTE = [
  { x: 20, z: -14 }, { x: 24, z: -17.5 },              // to the foot of the east stairs
  { x: 24, z: -28 }, { x: 24, z: -46, sprint: true },  // up the stairs, north along the walkway
  { x: 24, z: -26, sprint: true }, { x: 24, z: -17.5 }, // back south and down the stairs
  { x: 19.2, z: -19 }, { x: 19.2, z: -51 },            // east lane, past the crates and a container
  { x: 10, z: -58 }, { x: 10, z: -72 },                // between the containers
  { x: 7, z: -77 }, { x: 7, z: -90 },                  // past the barriers and the stacked container
  { x: 3, z: -92, hold: 'clear' },                     // wait here until wave 1 is cleared
  { x: 0, z: -101, hold: 'defend' },                   // at the door: wave 2 starts; defend a while
];
const DEFEND_SECONDS = 25;    // the full 60 s defence and the win are covered by tools/flow-test.js
const HOLD_LIMIT = 45;        // give up waiting for wave 1 after this many seconds (logged)
const HEALTH_FLOOR = 35;      // keep the robot alive so the route finishes; damage taken is still logged

export class AutoTest {
  constructor(g) {
    this.g = g; // { game, player, drones, rifle, level, hud, camera, step, setLoop, fx }
    this.walking = false;
    this.log = [];
    this.errors = [];
    this.frames = [];
    // Drone reaction counters, fed by the event hooks below.
    this.stats = { droneShots: 0, boltHitsOnPlayer: 0, damageTaken: 0, shotsFired: 0, droneHits: 0, kills: 0 };
    const ev = g.drones.events;
    const wrap = (name, fn) => { const prev = ev[name]; ev[name] = (...a) => { fn(...a); return prev?.(...a); }; };
    wrap('onShoot', () => { if (this.walking) this.stats.droneShots++; });
    wrap('onHit', () => { if (this.walking) this.stats.droneHits++; });
    wrap('onKill', () => { if (this.walking) this.stats.kills++; });
    const prevFire = g.rifle.events.onFire;
    g.rifle.events.onFire = (...a) => { if (this.walking) this.stats.shotsFired++; return prevFire?.(...a); };
  }

  // ---------- shared helpers ----------
  reset() {
    const { game, hud, fx, player } = this.g;
    rng.reseed(7);
    game.begin();
    hud.hideScreen();
    fx.clearScorches();
    for (let i = 0; i < 4; i++) fx.update(10); // let smoke, debris and sparks from the last spot burn out
    player.health = CFG.player.maxHealth;
  }
  run(seconds) { for (let i = 0; i < Math.round(seconds * 60); i++) this.g.step(DT); }
  place(pos, yaw, pitch) {
    const p = this.g.player;
    p.pos.set(...pos); p.vel.set(0, 0, 0); p.yaw = yaw; p.pitch = pitch;
    p.input.f = 0; p.input.r = 0; p.input.sprint = false;
    this.g.step(DT); // moves the camera to the new spot
  }
  aimAt(target) {
    const e = this.g.camera.position, p = this.g.player;
    p.yaw = Math.atan2(-(target.x - e.x), -(target.z - e.z));
    p.pitch = Math.atan2(target.y - e.y, Math.hypot(target.x - e.x, target.z - e.z));
  }
  // Put a live drone at a point in front of the camera and keep it there (no wandering, no firing).
  pinDrone(d, at) {
    d.pos.copy(at); d.vel.set(0, 0, 0); d.target.copy(at); d.pinned = true; d.fireIn = 999; d.strafe = 0;
  }
  ahead(dist, up = 0, side = 0) {
    const c = this.g.camera;
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion).setY(0).normalize();
    const r = new THREE.Vector3(-f.z, 0, f.x);
    return c.position.clone().addScaledVector(f, dist).addScaledVector(r, side).add(new THREE.Vector3(0, up, 0));
  }
  fireOnce() {
    const r = this.g.rifle;
    r.cooldown = 0; r.trigger = true; this.g.step(DT); r.trigger = false;
  }

  // ---------- part 1: the 6 camera spots ----------
  static SPOTS = ['dock_overview', 'walkway', 'firing_drone', 'drone_explosion', 'hud_combat', 'uplink_door'];

  spot(name) {
    const g = this.g;
    g.setLoop(false);
    this.reset();
    const live = () => g.drones.alive;
    // Frames to hold after the shot. Plan 7.1: fire once, wait 1 second, capture. The action spots
    // capture sooner, while the shot (tracer, flash, hit) or the blast is still on screen.
    let hold = 60;
    switch (name) {
      case 'dock_overview': // from the top of the east stairs, across the dock: cranes, masts and dishes in fog
        this.place([24, 2.4, -25], 0.62, 0.07);
        this.run(1);
        break;
      case 'walkway': // along the steel walkway with its railings, looking north
        this.place([24, 2.4, -31], 0.06, -0.06);
        this.run(1);
        break;
      case 'firing_drone': { // close up, shooting a drone 7 m away: tracer, muzzle flash, hit sparks, white flash
        this.place([0, 0, -30], 0, 0.1);
        const d = live()[0];
        this.pinDrone(d, this.ahead(7, 1.4, 1.2));
        for (const o of live().slice(1)) this.pinDrone(o, this.ahead(22, 4 + o.id, (o.id - 2) * 7));
        this.run(1);
        this.aimAt(d.pos);
        hold = 2;
        break;
      }
      case 'drone_explosion': { // the shot that kills a drone 10 m away; captured mid-blast
        this.place([0, 0, -30], 0, 0.12);
        const d = live()[0];
        this.pinDrone(d, this.ahead(10, 2.2, -0.8));
        for (const o of live().slice(1)) o.fireIn = 999;
        this.run(1);
        this.aimAt(d.pos);
        d.health = 1;
        hold = 14;
        break;
      }
      case 'hud_combat': { // mid-fight: three drones in view, hurt, half a magazine, damage flash
        this.place([-2, 0, -34], -0.1, 0.12);
        const ds = live();
        [[16, 3.2, -4], [20, 5.5, 3], [13, 2.4, 6]].forEach(([dist, up, side], i) => { if (ds[i]) this.pinDrone(ds[i], this.ahead(dist, up, side)); });
        if (ds[3]) ds[3].fireIn = 999;
        this.run(1);
        g.player.health = 64;
        g.rifle.ammo = 18; // the health drop also shows the red damage edge for a moment
        this.aimAt(ds[1].pos);
        hold = 2;
        break;
      }
      case 'uplink_door': { // wave 1 done, the player reaches the door: it slides open, "Defend the uplink"
        g.drones.clear();
        g.game.setState('reach');
        this.place([0, 0, -100], 0, 0);
        g.step(DT); // in range of the door: wave 2 starts
        this.place([2.5, 0, -89], -0.08, 0.12);
        this.run(1.2);
        break;
      }
      default: throw new Error(`unknown spot ${name}`);
    }
    this.fireOnce();
    for (let i = 0; i < hold; i++) g.step(DT);
    return { name, state: g.game.state, objective: g.hud.el('objective').textContent, drones: live().length, kills: g.game.kills,
      health: g.player.health, ammo: g.rifle.ammo, pos: g.player.pos.toArray().map((v) => +v.toFixed(2)) };
  }

  // ---------- part 2: the walk-and-shoot route ----------
  startWalk() {
    this.reset();
    const g = this.g, p = g.player;
    p.pos.set(...CFG.player.start); p.yaw = CFG.player.startYaw; p.pitch = 0;
    Object.assign(this, { walking: true, done: false, wp: 0, t: 0, holdT: 0, defendT: 0, stuckT: 0, bestDist: Infinity, frames: [], log: [] });
    this.stats = { droneShots: 0, boltHitsOnPlayer: 0, damageTaken: 0, shotsFired: 0, droneHits: 0, kills: 0 };
    this.issues = { stuck: [], insideBox: 0, insideBoxAt: null, offMap: 0, droneInBox: 0, droneInBoxAt: null, droneTooLow: 0, healthFloorHits: 0 };
    this.minDroneDist = Infinity;
    this.lastHealth = p.health;
    this.lastState = g.game.state;
    this.note(`start, state ${g.game.state}, ${g.drones.alive.length} drones`);
    g.setLoop(true);
  }
  note(msg) { this.log.push(`${this.t.toFixed(1)}s  ${msg}`); }
  onFrame(ms) { if (this.walking) this.frames.push(ms); }

  // Called by main.js at the start of every step while walking.
  update(dt) {
    if (!this.walking) return;
    try { this.walkStep(dt); } catch (e) { this.errors.push(`autotest: ${e.stack || e}`); this.finishWalk('error'); }
  }

  walkStep(dt) {
    const g = this.g, p = g.player, game = g.game;
    this.t += dt;
    if (game.state !== this.lastState) { this.note(`state -> ${game.state}`); this.lastState = game.state; }

    // Damage bookkeeping, then keep the robot alive.
    if (p.health < this.lastHealth) { this.stats.damageTaken += this.lastHealth - p.health; this.stats.boltHitsOnPlayer++; }
    if (p.health < HEALTH_FLOOR) { p.health = HEALTH_FLOOR; this.issues.healthFloorHits++; }
    this.lastHealth = p.health;

    this.checkCollisions();
    this.checkDrones();

    // Target: the nearest drone in clear sight within 60 m.
    const eye = g.camera.position;
    let target = null, best = 60;
    for (const d of g.drones.alive) {
      const dist = d.pos.distanceTo(eye);
      if (dist < best && g.drones.clearLine(eye, d.pos)) { best = dist; target = d; }
    }

    // Movement toward the current waypoint (in world space, turned into input relative to where we look).
    const wp = ROUTE[this.wp];
    const to = new THREE.Vector2(wp.x - p.pos.x, wp.z - p.pos.z);
    const dist = to.length();
    let moving = dist > 0.6;
    if (!moving) {
      if (wp.hold === 'clear' && game.state === 'wave1') {
        this.holdT += dt;
        if (this.holdT > HOLD_LIMIT) {
          this.note(`gave up waiting: ${g.drones.alive.length} wave-1 drones still up after ${HOLD_LIMIT} s; removing them`);
          for (const d of g.drones.alive) g.drones.damage(d, 9999, d.pos.clone());
        }
      } else if (wp.hold === 'defend') {
        this.defendT += dt;
        if (this.defendT >= DEFEND_SECONDS) return this.finishWalk('done');
      } else if (this.wp < ROUTE.length - 1) {
        this.note(`reached waypoint ${this.wp + 1} (${wp.x}, ${wp.z}) at height ${p.pos.y.toFixed(2)}`);
        this.wp++; this.bestDist = Infinity; this.stuckT = 0;
        return;
      }
    }

    // Stuck check: no 0.5 m of progress toward the waypoint in 2.5 s.
    if (moving) {
      if (dist < this.bestDist - 0.5) { this.bestDist = dist; this.stuckT = 0; }
      else if ((this.stuckT += dt) > 2.5) {
        this.issues.stuck.push({ t: +this.t.toFixed(1), at: [+p.pos.x.toFixed(2), +p.pos.y.toFixed(2), +p.pos.z.toFixed(2)], waypoint: this.wp + 1 });
        this.note(`STUCK at (${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)}) heading for waypoint ${this.wp + 1}; skipping ahead`);
        p.pos.set(wp.x, p.pos.y, wp.z); p.vel.set(0, 0, 0);
        this.bestDist = Infinity; this.stuckT = 0;
        moving = false;
      }
    }

    // Look: at the target if there is one, else where we walk. Turn at a human-ish rate.
    let wantYaw = p.yaw, wantPitch = 0;
    if (target) {
      wantYaw = Math.atan2(-(target.pos.x - eye.x), -(target.pos.z - eye.z));
      wantPitch = Math.atan2(target.pos.y - eye.y, Math.hypot(target.pos.x - eye.x, target.pos.z - eye.z));
    } else if (moving) {
      wantYaw = Math.atan2(-to.x, -to.y);
    }
    const dYaw = Math.atan2(Math.sin(wantYaw - p.yaw), Math.cos(wantYaw - p.yaw));
    const turn = 5 * dt;
    p.yaw += THREE.MathUtils.clamp(dYaw, -turn, turn);
    p.pitch += THREE.MathUtils.clamp(wantPitch - p.pitch, -turn, turn);
    g.rifle.trigger = !!target && Math.abs(dYaw) < 0.06 && Math.abs(wantPitch - p.pitch) < 0.06;

    if (moving) {
      const dir = to.clone().normalize();
      const fwd = new THREE.Vector2(-Math.sin(p.yaw), -Math.cos(p.yaw));
      const right = new THREE.Vector2(Math.cos(p.yaw), -Math.sin(p.yaw));
      p.input.f = THREE.MathUtils.clamp(dir.dot(fwd) * 2, -1, 1);
      p.input.r = THREE.MathUtils.clamp(dir.dot(right) * 2, -1, 1);
      p.input.sprint = !!wp.sprint;
    } else {
      p.input.f = 0; p.input.r = 0; p.input.sprint = false;
    }
  }

  // The player's body must never end up inside a solid box (a collision leak).
  checkCollisions() {
    const p = this.g.player, r = CFG.player.radius - 0.05;
    const { minX, maxX, minZ, maxZ } = CFG.map;
    if (p.pos.x < minX - 0.5 || p.pos.x > maxX + 0.5 || p.pos.z < minZ - 0.5 || p.pos.z > maxZ + 4.5 || p.pos.y < -0.5) {
      this.issues.offMap++;
    }
    for (const c of this.g.level.colliders) {
      const b = c.box;
      // Boxes no taller than a step are walked up onto, so touching their edge is fine.
      if (c.name === 'deck' || b.max.y <= p.pos.y + CFG.player.step || b.min.y >= p.pos.y + CFG.player.height) continue;
      const nx = Math.max(b.min.x, Math.min(p.pos.x, b.max.x)), nz = Math.max(b.min.z, Math.min(p.pos.z, b.max.z));
      if ((nx - p.pos.x) ** 2 + (nz - p.pos.z) ** 2 < r * r) {
        this.issues.insideBox++;
        this.issues.insideBoxAt ??= `${c.name} at (${p.pos.x.toFixed(2)}, ${p.pos.y.toFixed(2)}, ${p.pos.z.toFixed(2)}), t=${this.t.toFixed(1)}s`;
      }
    }
  }

  // Drones should keep their distance, stay above the deck and never sit inside a solid box.
  checkDrones() {
    const g = this.g;
    for (const d of g.drones.alive) {
      this.minDroneDist = Math.min(this.minDroneDist, d.pos.distanceTo(g.player.pos));
      if (d.pos.y < 2.0) this.issues.droneTooLow++;
      for (const c of g.level.colliders) {
        if (c.name === 'deck') continue;
        // Stricter than the centre point: the drone's body (about 1 m around the centre) must stay out too.
        if (tmpBox.copy(c.box).expandByScalar(0.5).containsPoint(d.pos)) {
          this.issues.droneInBox++;
          this.issues.droneInBoxAt ??= `drone ${d.id} in ${c.name}, t=${this.t.toFixed(1)}s`;
        }
      }
    }
  }

  finishWalk(how) {
    const g = this.g;
    this.walking = false;
    this.done = how;
    g.rifle.trigger = false;
    Object.assign(g.player.input, { f: 0, r: 0, sprint: false });
    this.note(`walk ended (${how}): state ${g.game.state}, kills ${g.game.kills}`);
  }

  result() {
    const g = this.g;
    return {
      done: this.done, seconds: +this.t.toFixed(1), waypointsReached: this.wp, waypointsTotal: ROUTE.length,
      finalState: g.game.state, kills: g.game.kills, stats: this.stats, issues: this.issues,
      minDroneDist: +this.minDroneDist.toFixed(1), frames: this.frames, log: this.log, errors: this.errors,
    };
  }
}
