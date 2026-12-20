// The VX-9 pulse rifle: hitscan from the screen centre against drone spheres and box colliders.
import * as THREE from 'three';
import { CFG } from './config.js';
import { rng } from './rng.js';

const R = CFG.rifle;
const ray = new THREE.Ray();

export class Rifle {
  constructor(camera, level, drones) {
    this.camera = camera;
    this.level = level;
    this.drones = drones;
    this.ammo = R.mag;
    this.cooldown = 0;
    this.reloading = 0;
    this.trigger = false;
    this.kick = 0;           // 0..1 recoil, decays (used by the view model in M3)
    this.events = { onFire: null, onReloadStart: null, onReloadEnd: null, onEmpty: null };
  }

  reset() { this.ammo = R.mag; this.cooldown = 0; this.reloading = 0; this.trigger = false; this.kick = 0; }

  reload() {
    if (this.reloading > 0 || this.ammo === R.mag) return false;
    this.reloading = R.reloadTime;
    this.events.onReloadStart?.();
    return true;
  }

  update(dt, canFire = true) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.kick = Math.max(0, this.kick - dt * 6);
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) { this.reloading = 0; this.ammo = R.mag; this.events.onReloadEnd?.(); }
      return;
    }
    if (this.trigger && canFire && this.cooldown <= 0) {
      if (this.ammo <= 0) { this.events.onEmpty?.(); this.reload(); return; }
      this.fire();
    }
  }

  // Fire one shot. Returns the hit description (also sent to events.onFire).
  fire() {
    this.ammo--;
    this.cooldown = R.fireInterval;
    this.kick = 1;
    const origin = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion()));
    dir.x += rng.range(-R.spread, R.spread); dir.y += rng.range(-R.spread, R.spread); dir.normalize();
    const hit = this.trace(origin, dir);
    if (hit.drone) this.drones.damage(hit.drone, R.damage, hit.point);
    this.events.onFire?.(origin, dir, hit);
    if (this.ammo === 0) this.reload();
    return hit;
  }

  // Nearest hit among drones, box colliders and the sea. Always returns a point.
  trace(origin, dir) {
    let best = { dist: R.range, point: origin.clone().addScaledVector(dir, R.range), kind: 'none', normal: null, drone: null };
    const dh = this.drones.raycast(origin, dir, R.range);
    if (dh && dh.dist < best.dist) best = { dist: dh.dist, point: dh.point, kind: 'drone', drone: dh.drone, normal: dir.clone().negate() };
    ray.set(origin, dir);
    for (const c of this.level.colliders) {
      const p = ray.intersectBox(c.box, new THREE.Vector3());
      if (!p) continue;
      const dist = p.distanceTo(origin);
      if (dist < best.dist) best = { dist, point: p, kind: c.kind, drone: null, normal: boxNormal(c.box, p) };
    }
    return best;
  }
}

// Face normal of an axis-aligned box at a surface point.
function boxNormal(box, p) {
  const e = 1e-3;
  if (Math.abs(p.x - box.min.x) < e) return new THREE.Vector3(-1, 0, 0);
  if (Math.abs(p.x - box.max.x) < e) return new THREE.Vector3(1, 0, 0);
  if (Math.abs(p.y - box.min.y) < e) return new THREE.Vector3(0, -1, 0);
  if (Math.abs(p.y - box.max.y) < e) return new THREE.Vector3(0, 1, 0);
  if (Math.abs(p.z - box.min.z) < e) return new THREE.Vector3(0, 0, -1);
  return new THREE.Vector3(0, 0, 1);
}
