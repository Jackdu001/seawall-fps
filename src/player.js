// First-person player: an upright capsule (treated as a cylinder) against the level's box colliders.
import * as THREE from 'three';
import { CFG } from './config.js';

const P = CFG.player;

export class Player {
  constructor(camera, level) {
    this.camera = camera;
    this.level = level;
    this.pos = new THREE.Vector3(...P.start); // feet position
    this.vel = new THREE.Vector3();
    this.yaw = P.startYaw;
    this.pitch = 0;
    this.onGround = true;
    this.health = P.maxHealth;
    this.alive = true;
    this.input = { f: 0, r: 0, sprint: false, jump: false };
    this.stepDist = 0;      // distance walked since the last footstep
    this.onStep = null;     // callback(surfaceKind) for footstep sounds
    this.bob = 0;
    this.moveSpeed = 0;
    // Stairs (step 9, Jack: walking up felt glitchy): each 0.3 m step lifts the feet in one frame.
    // eyeLag soaks up that jump and lets the camera catch up smoothly instead.
    this.eyeLag = 0;
    this.updateCamera();
  }

  reset() {
    this.pos.set(...P.start); this.vel.set(0, 0, 0);
    this.yaw = P.startYaw; this.pitch = 0; this.health = P.maxHealth; this.alive = true;
    this.eyeLag = 0;
    this.updateCamera();
  }

  look(dx, dy) {
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -1.45, 1.45);
  }

  damage(amount) {
    if (!this.alive) return;
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) this.alive = false;
  }

  // Which surface is under the feet ('metal' or 'concrete'), for footstep sounds.
  surface() {
    const { x, y, z } = this.pos;
    let best = null, top = -Infinity;
    for (const c of this.level.colliders) {
      const b = c.box;
      if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y <= y + 0.05 && b.max.y > top) { top = b.max.y; best = c; }
    }
    return best ? best.kind : 'concrete';
  }

  update(dt) {
    if (!this.alive) { this.updateCamera(); return; }
    const inp = this.input;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const wish = fwd.multiplyScalar(inp.f).add(right.multiplyScalar(inp.r));
    if (wish.lengthSq() > 1) wish.normalize();
    const speed = inp.sprint && inp.f > 0 ? P.sprint : P.walk;
    const target = wish.multiplyScalar(speed);
    const a = (this.onGround ? P.accel : P.airAccel) * dt;
    const dvx = target.x - this.vel.x, dvz = target.z - this.vel.z;
    const dl = Math.hypot(dvx, dvz);
    if (dl > 0) { const k = Math.min(1, a / dl); this.vel.x += dvx * k; this.vel.z += dvz * k; }

    if (inp.jump && this.onGround) { this.vel.y = P.jump; this.onGround = false; }
    inp.jump = false;
    this.vel.y -= P.gravity * dt;

    // Move one axis at a time, pushing out of boxes after each.
    const before = this.pos.clone();
    const wasOnGround = this.onGround;
    this.pos.x += this.vel.x * dt; this.collideXZ('x');
    this.pos.z += this.vel.z * dt; this.collideXZ('z');
    this.pos.y += this.vel.y * dt;
    this.collideY();
    // Stepped up or down a stair while walking: keep the camera where it was and ease it over.
    const stepJump = this.pos.y - before.y;
    if (wasOnGround && this.onGround && Math.abs(stepJump) > 0.02) this.eyeLag = THREE.MathUtils.clamp(this.eyeLag - stepJump, -0.9, 0.9);
    this.eyeLag *= Math.exp(-9 * dt);
    if (Math.abs(this.eyeLag) < 0.0005) this.eyeLag = 0;

    // Stay on the dock.
    const { minX, maxX, minZ, maxZ } = CFG.map;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, minX + P.radius, maxX - P.radius);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, minZ, maxZ + 3.5);

    const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
    this.moveSpeed = moved / Math.max(dt, 1e-6);
    if (this.onGround && moved > 0.0005) {
      this.stepDist += moved;
      const stride = inp.sprint ? 2.6 : 2.0;
      if (this.stepDist >= stride) { this.stepDist = 0; this.onStep?.(this.surface()); }
      // Head bob follows the footsteps: one dip per step, lowest when the foot lands (Jack: bob was too fast).
      this.bob = this.stepDist / stride;
    }
    this.updateCamera();
  }

  collideXZ(axis) {
    const r = P.radius, feet = this.pos.y, head = this.pos.y + P.height;
    for (const c of this.level.colliders) {
      const b = c.box;
      if (b.max.y <= feet + P.step || b.min.y >= head) continue; // low enough to step onto, or above the head
      const nx = Math.max(b.min.x, Math.min(this.pos.x, b.max.x));
      const nz = Math.max(b.min.z, Math.min(this.pos.z, b.max.z));
      const dx = this.pos.x - nx, dz = this.pos.z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), push = r - d;
        if (axis === 'x') this.pos.x += (dx / d) * push; else this.pos.z += (dz / d) * push;
      } else {
        // Centre inside the box: push out the shortest way along this axis.
        if (axis === 'x') this.pos.x = (this.pos.x - b.min.x < b.max.x - this.pos.x) ? b.min.x - r : b.max.x + r;
        else this.pos.z = (this.pos.z - b.min.z < b.max.z - this.pos.z) ? b.min.z - r : b.max.z + r;
      }
      if (axis === 'x') this.vel.x = 0; else this.vel.z = 0;
    }
  }

  collideY() {
    const r = P.radius;
    // Ceiling: stop upward motion when the head enters a box overhead.
    if (this.vel.y > 0) {
      const head = this.pos.y + P.height;
      for (const c of this.level.colliders) {
        const b = c.box;
        if (this.pos.x + r * 0.7 < b.min.x || this.pos.x - r * 0.7 > b.max.x || this.pos.z + r * 0.7 < b.min.z || this.pos.z - r * 0.7 > b.max.z) continue;
        if (head > b.min.y && this.pos.y < b.min.y) { this.pos.y = b.min.y - P.height; this.vel.y = 0; }
      }
    }
    const ground = this.level.groundAt(this.pos.x, this.pos.z, r, this.pos.y + P.step);
    if (this.pos.y <= ground + 0.001 && this.vel.y <= 0) {
      // Snap up steps when walking; land when falling.
      this.pos.y = ground; this.vel.y = 0; this.onGround = true;
    } else if (this.onGround && this.vel.y <= 0 && this.pos.y - ground < P.step && ground > -Infinity) {
      this.pos.y = ground; this.vel.y = 0; // stick to the ground walking down steps
    } else {
      this.onGround = false;
    }
    if (this.pos.y < -5) { this.pos.y = 0; this.vel.y = 0; } // safety net
  }

  updateCamera() {
    const bobY = this.onGround ? -(1 + Math.cos(this.bob * Math.PI * 2)) * 0.5 * 0.04 * Math.min(1, this.moveSpeed / P.walk) : 0;
    this.camera.position.set(this.pos.x, this.pos.y + P.eye + bobY + this.eyeLag, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
