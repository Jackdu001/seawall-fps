// Red attack drones: hover between points, keep their distance, strafe and fire bolts.
// Hits use a simple invisible sphere per drone (plan section 5), never the detailed mesh.
import * as THREE from 'three';
import { CFG } from './config.js';
import { rng } from './rng.js';

const D = CFG.drone;
const tmp = new THREE.Vector3();
const ray = new THREE.Ray();
const eb = new THREE.Box3();     // a collider grown by the drone's clearance
const hitP = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const CLEAR = 1.0;               // metres a drone keeps from walls, roofs and containers

// Gray-box drone: body, four rotor rings, eye and gun. Replaced by the downloaded model in M2.
export function makeBoxDrone() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0x9a1a14, roughness: 0.45, metalness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xff7a20, emissive: 0xff5a10, emissiveIntensity: 2.5 });
  const eye = new THREE.MeshStandardMaterial({ color: 0xff2010, emissive: 0xff1508, emissiveIntensity: 4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 1.1), red);
  g.add(body);
  g.userData.rotors = [];
  for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 24), glow);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.1, z);
    g.add(ring); g.userData.rotors.push(ring);
  }
  const e = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), eye);
  e.position.set(0, 0, -0.58); g.add(e);
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), red);
  gun.rotation.x = Math.PI / 2; gun.position.set(0, -0.32, -0.3); g.add(gun);
  g.userData.flashMats = [red];
  return g;
}

export class Drones {
  constructor(scene, level, makeMesh = makeBoxDrone) {
    this.scene = scene;
    this.level = level;
    this.makeMesh = makeMesh;
    this.list = [];
    this.bolts = [];
    this.events = { onShoot: null, onBoltHit: null, onKill: null, onHit: null, onWreckSmoke: null, onWreckLand: null };
    this.wrecks = [];
    this.boltGeo = new THREE.SphereGeometry(0.09, 8, 6); // visual only; hits use D.boltRadius
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0xff3a14 });
    this.boltMat.color.multiplyScalar(3); // over-bright so bloom (M2) makes it glow
  }

  get alive() { return this.list.filter((d) => d.alive); }

  spawn(at) {
    const mesh = this.makeMesh();
    mesh.position.copy(at);
    this.scene.add(mesh);
    const d = {
      mesh, alive: true, health: D.health, pos: mesh.position, vel: new THREE.Vector3(),
      target: at.clone(), retarget: 0, fireIn: rng.range(D.fireMin, D.fireMax) + 1,
      strafe: rng.sign(), flash: 0, bobPhase: rng.range(0, Math.PI * 2), id: this.list.length,
    };
    this.list.push(d);
    return d;
  }

  clear() {
    for (const d of this.list) this.scene.remove(d.mesh);
    for (const b of this.bolts) this.scene.remove(b.mesh);
    for (const w of this.wrecks) this.scene.remove(w.mesh);
    this.list = []; this.bolts = []; this.wrecks = [];
  }

  // Pick a hover point at a comfortable distance from the player, inside the map, with some altitude.
  pickTarget(d, playerPos) {
    const ang = Math.atan2(d.pos.x - playerPos.x, d.pos.z - playerPos.z) + rng.range(-0.9, 0.9);
    const dist = rng.range(D.keepMin, D.keepMax);
    const { minX, maxX, minZ, maxZ } = CFG.map;
    d.target.set(
      THREE.MathUtils.clamp(playerPos.x + Math.sin(ang) * dist, minX - 6, maxX + 6),
      rng.range(D.hoverMin, D.hoverMax),
      THREE.MathUtils.clamp(playerPos.z + Math.cos(ang) * dist, minZ - 4, maxZ + 4),
    );
    // Never hover inside or under a solid box (e.g. the uplink building): lift the point above its roof.
    for (const c of this.level.colliders) {
      eb.copy(c.box).expandByScalar(CLEAR + 0.5);
      if (eb.containsPoint(d.target)) d.target.y = Math.max(d.target.y, eb.max.y + 0.5);
    }
    d.retarget = rng.range(2.5, 5);
  }

  // The first collider (grown by CLEAR) the drone would hit flying from pos along vel for `ahead` seconds.
  blockAhead(pos, vel, ahead) {
    const len = vel.length() * ahead;
    if (len < 0.05) return null;
    ray.set(pos, hitP.copy(vel).divideScalar(vel.length()));
    let best = null, bestD = len;
    for (const c of this.level.colliders) {
      if (c.name === 'deck') continue; // the deck: the 2.2 m floor below handles it
      eb.copy(c.box).expandByScalar(CLEAR);
      if (eb.containsPoint(pos)) continue;
      const p = ray.intersectBox(eb, tmp2);
      if (p) { const dd = p.distanceTo(pos); if (dd < bestD) { bestD = dd; best = c.box; } }
    }
    return best;
  }

  // Push a drone back out of any collider it has entered (grown by CLEAR), the shortest way
  // sideways or up (never down through a roof). Drones have no body collision of their own.
  pushOut(d) {
    const p = d.pos;
    for (const c of this.level.colliders) {
      eb.copy(c.box).expandByScalar(CLEAR);
      if (!eb.containsPoint(p)) continue;
      const opts = [[p.x - eb.min.x, 'x', eb.min.x], [eb.max.x - p.x, 'x', eb.max.x], [eb.max.y - p.y, 'y', eb.max.y],
        [p.z - eb.min.z, 'z', eb.min.z], [eb.max.z - p.z, 'z', eb.max.z]];
      opts.sort((a, b) => a[0] - b[0]);
      const [, axis, to] = opts[0];
      p[axis] = to + (to === eb.max[axis] ? 0.01 : -0.01);
      d.vel[axis] = 0;
    }
  }

  // Is the straight line from a to b free of box colliders?
  clearLine(a, b) {
    tmp.subVectors(b, a);
    const len = tmp.length();
    ray.set(a, tmp.divideScalar(len));
    for (const c of this.level.colliders) {
      const hit = ray.intersectBox(c.box, new THREE.Vector3());
      if (hit && hit.distanceTo(a) < len - 0.3) return false;
    }
    return true;
  }

  // Ray hit test against drone spheres. Returns { drone, dist, point } or null.
  raycast(origin, dir, maxDist) {
    let best = null;
    ray.set(origin, dir);
    for (const d of this.list) {
      if (!d.alive) continue;
      const sphere = new THREE.Sphere(d.pos, D.radius);
      const p = ray.intersectSphere(sphere, new THREE.Vector3());
      if (!p) continue;
      const dist = p.distanceTo(origin);
      if (dist <= maxDist && (!best || dist < best.dist)) best = { drone: d, dist, point: p };
    }
    return best;
  }

  damage(d, amount, point) {
    if (!d.alive) return;
    d.health -= amount;
    d.flash = 0.08;
    this.events.onHit?.(d, point);
    if (d.health <= 0) {
      d.alive = false;
      this.events.onKill?.(d);
      // The wreck drops, tumbles, lands on the deck (or in the sea) and smokes.
      d.mesh.userData.setFlash?.(false);
      d.mesh.userData.setDead?.();
      this.wrecks.push({ mesh: d.mesh, vel: d.vel.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 1.5, 0)),
        spin: new THREE.Vector3(rng.range(-3, 3), rng.range(-2, 2), rng.range(-3, 3)), landed: false, smoke: 0, smokeLeft: 9 });
    }
  }

  update(dt, player) {
    const eye = new THREE.Vector3(player.pos.x, player.pos.y + 1.4, player.pos.z);
    for (const d of this.list) {
      if (!d.alive) continue;
      d.retarget -= dt;
      // d.pinned: held in place by the autotest camera spots (step 6); never set in normal play.
      if (!d.pinned && (d.retarget <= 0 || d.pos.distanceTo(d.target) < 1)) this.pickTarget(d, player.pos);
      // Steer toward the hover point with a sideways strafe, smoothly.
      tmp.subVectors(d.target, d.pos);
      const dist = tmp.length();
      if (dist > 0.01) tmp.multiplyScalar(Math.min(D.speed, dist * 1.5) / dist);
      const side = new THREE.Vector3(-(eye.z - d.pos.z), 0, eye.x - d.pos.x).normalize().multiplyScalar(d.strafe * 1.6);
      tmp.add(side);
      // Something solid ahead (e.g. the uplink building): climb over it, slowing sideways.
      // Very tall thin things (crane legs, masts) are passed by sliding sideways instead.
      const block = this.blockAhead(d.pos, d.vel.lengthSq() > 1 ? d.vel : tmp, 0.9);
      if (block) {
        if (block.max.y < 14) { tmp.x *= 0.35; tmp.z *= 0.35; tmp.y = Math.max(tmp.y, D.speed * 0.9); }
        else { const s2 = new THREE.Vector3(-tmp.z, 0, tmp.x).normalize().multiplyScalar(D.speed); tmp.add(s2); }
      }
      d.vel.lerp(tmp, Math.min(1, dt * 2.2));
      d.pos.addScaledVector(d.vel, dt);
      this.pushOut(d);
      d.bobPhase += dt * 2.1;
      d.pos.y += Math.sin(d.bobPhase) * 0.12 * dt * 2.1;
      if (d.pos.y < 2.2) d.pos.y = 2.2;
      // Face the player and bank with the motion.
      d.mesh.lookAt(eye.x, d.pos.y, eye.z);
      d.mesh.rotateY(Math.PI); // model front is -Z
      d.mesh.rotation.z += THREE.MathUtils.clamp(-d.vel.x * 0.03, -0.3, 0.3);
      for (const r of d.mesh.userData.rotors || []) {
        if (r.userData.spinAxis) r.rotateOnAxis(r.userData.spinAxis, dt * 30); else r.rotation.z += dt * 25;
      }
      // Hit flash (white).
      if (d.flash > 0) d.flash -= dt;
      if (d.mesh.userData.setFlash) d.mesh.userData.setFlash(d.flash > 0);
      else for (const m of d.mesh.userData.flashMats || []) m.emissive?.setScalar(d.flash > 0 ? 1.5 : 0);
      // Fire when the player is in sight.
      d.fireIn -= dt;
      if (d.fireIn <= 0) {
        d.fireIn = rng.range(D.fireMin, D.fireMax);
        if (player.alive && d.pos.distanceTo(eye) < D.sight && this.clearLine(d.pos, eye)) this.fire(d, eye);
      }
    }
    this.updateBolts(dt, player, eye);
    this.updateWrecks(dt);
  }

  updateWrecks(dt) {
    for (const w of this.wrecks) {
      const m = w.mesh;
      if (!w.landed) {
        w.vel.y -= 16 * dt;
        m.position.addScaledVector(w.vel, dt);
        m.rotation.x += w.spin.x * dt; m.rotation.y += w.spin.y * dt; m.rotation.z += w.spin.z * dt;
        const g = Math.max(this.level.groundAt(m.position.x, m.position.z, 0.6, m.position.y + 0.5), -2.6);
        if (m.position.y <= g + 0.35) {
          m.position.y = g + 0.35;
          w.landed = true;
          m.rotation.x = rng.range(-0.25, 0.25); m.rotation.z = rng.range(-0.4, 0.4);
          this.events.onWreckLand?.(m.position, g > -2);
          if (g <= -2) w.smokeLeft = 0; // sank in the sea
        }
      }
      if (w.smokeLeft > 0) {
        w.smokeLeft -= dt; w.smoke -= dt;
        if (w.smoke <= 0) { w.smoke = 0.18; this.events.onWreckSmoke?.(m.position.clone().add(new THREE.Vector3(0, 0.4, 0))); }
      }
    }
  }

  fire(d, eye) {
    const from = d.pos.clone().add(new THREE.Vector3(0, -0.35, 0));
    // Lead slightly and add a little inaccuracy so the player can dodge.
    const aim = eye.clone().add(new THREE.Vector3(rng.range(-0.8, 0.8), rng.range(-0.5, 0.5), rng.range(-0.8, 0.8)));
    const dir = aim.sub(from).normalize();
    const mesh = new THREE.Mesh(this.boltGeo, this.boltMat);
    mesh.position.copy(from);
    mesh.scale.set(1, 1, 7);
    mesh.lookAt(from.clone().add(dir));
    this.scene.add(mesh);
    this.bolts.push({ mesh, dir, life: 3 });
    this.events.onShoot?.(d, from);
  }

  updateBolts(dt, player, eye) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      const step = D.boltSpeed * dt;
      const from = b.mesh.position.clone();
      b.mesh.position.addScaledVector(b.dir, step);
      b.life -= dt;
      let dead = b.life <= 0;
      // Player hit: distance from the bolt's path to the player's body line.
      const body = new THREE.Line3(new THREE.Vector3(player.pos.x, player.pos.y + 0.2, player.pos.z), eye);
      const seg = new THREE.Line3(from, b.mesh.position);
      const pOnBody = new THREE.Vector3(), pOnSeg = new THREE.Vector3();
      closestPointsSegSeg(seg, body, pOnSeg, pOnBody);
      if (!dead && player.alive && pOnSeg.distanceTo(pOnBody) < CFG.player.radius + D.boltRadius) {
        player.damage(D.boltDamage);
        this.events.onBoltHit?.(b, 'player', pOnSeg);
        dead = true;
      }
      if (!dead) {
        ray.set(from, b.dir);
        for (const c of this.level.colliders) {
          const hit = ray.intersectBox(c.box, new THREE.Vector3());
          if (hit && hit.distanceTo(from) <= step) { this.events.onBoltHit?.(b, c.kind, hit); dead = true; break; }
        }
      }
      if (dead) { this.scene.remove(b.mesh); this.bolts.splice(i, 1); }
    }
  }
}

// Closest points between two segments (for bolt vs player body).
function closestPointsSegSeg(s1, s2, out1, out2) {
  const d1 = s1.delta(new THREE.Vector3()), d2 = s2.delta(new THREE.Vector3());
  const r = new THREE.Vector3().subVectors(s1.start, s2.start);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t;
  if (a <= 1e-9 && e <= 1e-9) { s = t = 0; }
  else if (a <= 1e-9) { s = 0; t = THREE.MathUtils.clamp(f / e, 0, 1); }
  else {
    const c = d1.dot(r);
    if (e <= 1e-9) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); }
    else {
      const b = d1.dot(d2), denom = a * e - b * b;
      s = denom !== 0 ? THREE.MathUtils.clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((b - c) / a, 0, 1); }
    }
  }
  out1.copy(s1.start).addScaledVector(d1, s);
  out2.copy(s2.start).addScaledVector(d2, t);
}
