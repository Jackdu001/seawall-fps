// The sea-wall dock, about 60 x 120 m (plan section 3).
// Every solid thing gets an invisible axis-aligned box collider (plan section 5):
// the player and bullets only ever collide with these boxes, never with detailed meshes.
// North is -Z. The player starts at the south end; the UPLINK building is at the north end.
import * as THREE from 'three';
import { CFG } from './config.js';

export class Level {
  constructor(scene, mats = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'level';
    scene.add(this.group);
    this.colliders = [];   // { box: THREE.Box3, kind: 'metal'|'concrete', name }
    this.props = [];       // { name, kind, box, mesh } for later model swaps (M2)
    this.mats = {
      deck: new THREE.MeshStandardMaterial({ color: 0x555b62, roughness: 0.8 }),
      wall: new THREE.MeshStandardMaterial({ color: 0x6b7178, roughness: 0.85 }),
      container: new THREE.MeshStandardMaterial({ color: 0x4d6a86, roughness: 0.6, metalness: 0.3 }),
      container2: new THREE.MeshStandardMaterial({ color: 0x8a4a2e, roughness: 0.6, metalness: 0.3 }),
      crate: new THREE.MeshStandardMaterial({ color: 0x7a7a6a, roughness: 0.7 }),
      barrier: new THREE.MeshStandardMaterial({ color: 0x8d8d86, roughness: 0.9 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x3c4148, roughness: 0.5, metalness: 0.7 }),
      building: new THREE.MeshStandardMaterial({ color: 0x5d636a, roughness: 0.8 }),
      door: new THREE.MeshStandardMaterial({ color: 0x9a8a3a, roughness: 0.5, metalness: 0.5 }),
      sea: new THREE.MeshStandardMaterial({ color: 0x0b1a26, roughness: 0.3 }),
    };
    this.mats.grate = this.mats.steel;
    this.mats.rust = this.mats.steel;
    Object.assign(this.mats, mats); // M2: textured PBR materials from main.js replace the gray ones
    this.build();
  }

  // Box with its bottom at y. Adds a collider unless opts.collide === false.
  box(name, x, y, z, w, h, d, mat, opts = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    worldUV(geo, mat.userData.tile || 2, x, y + h / 2, z);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h / 2, z);
    if (opts.rotY) mesh.rotation.y = opts.rotY;
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = true;
    mesh.name = name;
    this.group.add(mesh);
    let collider = null;
    if (opts.collide !== false) {
      // Colliders are axis-aligned: a 90-degree turn swaps width and depth.
      const turned = opts.rotY && Math.abs(Math.sin(opts.rotY)) > 0.7;
      const cw = turned ? d : w, cd = turned ? w : d;
      const box = new THREE.Box3(new THREE.Vector3(x - cw / 2, y, z - cd / 2), new THREE.Vector3(x + cw / 2, y + h, z + cd / 2));
      collider = { box, kind: opts.kind || 'concrete', name };
      this.colliders.push(collider);
    }
    if (opts.prop) this.props.push({ name, kind: opts.prop, mesh, collider, size: [w, h, d], pos: [x, y, z], rotY: opts.rotY || 0 });
    return mesh;
  }

  build() {
    const { minX, maxX, minZ, maxZ } = CFG.map;
    const m = this.mats;
    const W = maxX - minX, L = maxZ - minZ, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;

    // Deck slab (top at y = 0) and the sea around it.
    this.deck = this.box('deck', cx, -3, cz, W, 3, L + 8, m.deck, { kind: 'concrete', castShadow: false });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), m.sea);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -2.2; sea.name = 'sea';
    this.group.add(sea);
    this.sea = sea;

    // Sea-wall parapets along both long sides and the south end.
    this.box('parapet_w', minX - 0.3, 0, cz, 0.6, 1.1, L + 8, m.wall);
    this.box('parapet_e', maxX + 0.3, 0, cz, 0.6, 1.1, L + 8, m.wall);
    this.box('parapet_s', cx, 0, maxZ + 4.3, W + 1.2, 1.1, 0.6, m.wall);

    // Shipping containers (about 6.06 x 2.59 x 2.44 m), single and stacked.
    const C = [6.06, 2.59, 2.44];
    const containers = [
      // [x, z, rotY, stack, colour]
      [-14, -16, 0, 1, 0], [-7.5, -24, Math.PI / 2, 2, 1], [9, -20, 0, 1, 1],
      [-20, -38, Math.PI / 2, 2, 0], [4, -40, 0, 1, 0], [13, -46, Math.PI / 2, 1, 1],
      [-9, -55, 0, 1, 1], [-16, -70, 0, 2, 0], [6, -66, Math.PI / 2, 1, 0],
      [-4, -80, 0, 1, 1], [12, -84, 0, 2, 0], [-18, -92, Math.PI / 2, 1, 1],
    ];
    containers.forEach(([x, z, r, stack, c], i) => {
      for (let s = 0; s < stack; s++) {
        this.box(`container_${i}_${s}`, x, s * C[1], z, C[0], C[1], C[2], c ? m.container2 : m.container, { rotY: r, kind: 'metal', prop: 'container' });
      }
    });

    // Crates and ammo boxes.
    const crates = [[-2, -12], [-1, -13.4], [16, -30], [17.3, -30.4], [-24, -50], [0, -60], [1.3, -61], [20, -64], [-10, -88], [8, -96], [-6, -100]];
    crates.forEach(([x, z], i) => this.box(`crate_${i}`, x, 0, z, 1.2, 1.05, 1.2, m.crate, { kind: 'metal', prop: 'crate' }));
    this.box('crate_stack', -1.4, 1.05, -12.6, 1.2, 1.05, 1.2, m.crate, { kind: 'metal', prop: 'crate' });
    // Ammo boxes (model proportions 0.65 x 0.8 x 1.0, scaled to 0.57 x 0.7 x 0.88).
    const ammo = [[-3.3, -11.6, 0], [15.4, -28.6, Math.PI / 2], [-22.6, -50.4, 0], [21.4, -63.2, Math.PI / 2], [6.6, -95.2, 0]];
    ammo.forEach(([x, z, r], i) => this.box(`ammo_${i}`, x, 0, z, 0.57, 0.7, 0.88, m.crate, { rotY: r, kind: 'metal', prop: 'ammo_box' }));

    // Concrete barriers (2.0 x 1.0 x 0.4 m, the model's own size).
    const barriers = [[-6, -32, 0], [-3.9, -32, 0], [18, -54, Math.PI / 2], [-12, -62, 0], [2, -74, 0], [4.1, -74, 0], [-24, -82, Math.PI / 2], [10, -102, 0], [-10, -103, 0]];
    barriers.forEach(([x, z, r], i) => this.box(`barrier_${i}`, x, 0, z, 2.0, 1.0, 0.4, m.barrier, { rotY: r, kind: 'concrete', prop: 'barrier' }));

    // Raised steel walkway along the east side, with stairs at its south end and railings.
    const wx = 24, wW = 3, wTop = 2.4, wz0 = -24, wz1 = -86;
    this.box('walkway', wx, wTop - 0.25, (wz0 + wz1) / 2, wW, 0.25, wz0 - wz1, m.grate, { kind: 'metal', prop: 'walkway' });
    for (const zz of [-30, -45, -60, -75]) {
      this.box(`walkway_leg_${zz}`, wx - 1.2, 0, zz, 0.3, wTop - 0.25, 0.3, m.rust, { kind: 'metal' });
      this.box(`walkway_leg2_${zz}`, wx + 1.2, 0, zz, 0.3, wTop - 0.25, 0.3, m.rust, { kind: 'metal' });
    }
    const steps = 8, stepH = wTop / steps, stepD = 0.5;
    for (let i = 0; i < steps; i++) {
      const top = stepH * (i + 1);
      this.box(`stair_${i}`, wx, 0, wz0 + (steps - i) * stepD - stepD / 2, wW, top, stepD, m.grate, { kind: 'metal' });
    }
    // Railings: thin rail colliders 1.1 m tall on both walkway edges.
    this.railings = [];
    for (const side of [-1, 1]) {
      const rx = wx + side * (wW / 2 - 0.05);
      this.box(`rail_${side}`, rx, wTop, (wz0 + wz1) / 2, 0.08, 1.1, wz0 - wz1, m.steel, { kind: 'metal', prop: 'railing' });
    }
    this.box('rail_end', wx, wTop, wz1 + 0.05, wW, 1.1, 0.08, m.steel, { kind: 'metal', prop: 'railing' });
    this.walkway = { x: wx, top: wTop, z0: wz0, z1: wz1, width: wW };
    this.buildRailings(wx, wW, wTop, wz0, wz1);

    // UPLINK building at the north end with a big sliding door facing south.
    const bz0 = -120, bz1 = CFG.uplink.doorZ, bH = 9, doorW = 6, doorH = 5;
    const bd = bz1 - bz0, bzc = (bz0 + bz1) / 2;
    this.box('uplink_left', -8.5 - 0.0, 0, bzc, 11, bH, bd, m.building, { prop: 'uplink' });
    this.box('uplink_right', 8.5, 0, bzc, 11, bH, bd, m.building, { prop: 'uplink' });
    this.box('uplink_lintel', 0, doorH, bzc, doorW, bH - doorH, bd, m.building, { prop: 'uplink' });
    this.box('uplink_back', 0, 0, bz0 + 1, doorW, doorH, 2, m.building, { prop: 'uplink' });
    this.door = this.box('uplink_door', 0, 0, bz1 - 0.2, doorW, doorH, 0.3, m.door, { kind: 'metal', prop: 'door' });
    this.doorCollider = this.colliders[this.colliders.length - 1];
    this.doorClosedX = 0;
    this.doorOpen = 0; // 0 closed .. 1 open
    this.doorH = doorH;
    this.uplinkFrontZ = bz1;

    // Decorative cranes and radar masts (gray-box stand-ins, swapped for models in M2).
    this.decor = [];
    const crane = (name, x, z) => {
      this.box(`${name}_leg`, x, 0, z, 1.2, 26, 1.2, m.steel, { kind: 'metal' });
      const arm = this.box(`${name}_arm`, x, 26, z + 8, 1.0, 1.0, 26, m.steel, { collide: false });
      this.decor.push({ name, kind: 'crane', pos: [x, 0, z], parts: [arm] });
    };
    crane('crane_a', -27, -58);
    crane('crane_b', 27, -104);
    const mast = (name, x, z, h) => {
      this.box(`${name}_mast`, x, 0, z, 0.6, h, 0.6, m.rust, { kind: 'metal' });
      this.decor.push({ name, kind: 'radar', pos: [x, h, z] });
    };
    mast('radar_a', -27, -16, 12);
    mast('radar_b', 27, -12, 9);
    mast('radar_c', -27, -110, 14);

    // Drone spawn points: out over the sea and high above the far end.
    this.spawns = [
      new THREE.Vector3(-45, 12, -60), new THREE.Vector3(45, 12, -50), new THREE.Vector3(0, 16, -135),
      new THREE.Vector3(-40, 14, -100), new THREE.Vector3(40, 14, -95), new THREE.Vector3(-35, 10, -20),
      new THREE.Vector3(38, 11, -25),
    ];
  }

  // Railings built in code: posts plus top and middle rails. The solid rail boxes stay as
  // invisible colliders, so the player can't fall off the walkway.
  buildRailings(wx, wW, wTop, wz0, wz1) {
    for (const p of this.props) if (p.kind === 'railing') p.mesh.visible = false;
    const mat = this.mats.steel;
    const len = wz0 - wz1;
    const posts = [];
    for (const side of [-1, 1]) {
      const rx = wx + side * (wW / 2 - 0.05);
      for (let z = wz0; z >= wz1; z -= 1.6) posts.push([rx, z]);
      for (const ry of [0.55, 1.08]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), mat);
        rail.position.set(rx, wTop + ry, (wz0 + wz1) / 2);
        rail.castShadow = true;
        this.group.add(rail);
      }
    }
    for (let x = wx - wW / 2; x <= wx + wW / 2 + 0.01; x += 1.5) posts.push([x, wz1 + 0.05]);
    for (const ry of [0.55, 1.08]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(wW, 0.05, 0.05), mat);
      rail.position.set(wx, wTop + ry, wz1 + 0.05);
      this.group.add(rail);
    }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 1.1, 0.06), mat, posts.length);
    const mtx = new THREE.Matrix4();
    posts.forEach(([x, z], i) => im.setMatrixAt(i, mtx.makeTranslation(x, wTop + 0.55, z)));
    im.castShadow = true;
    this.group.add(im);
  }

  // Slide the door sideways (into the left wall). t: 0 closed .. 1 open.
  setDoorOpen(t) {
    this.doorOpen = THREE.MathUtils.clamp(t, 0, 1);
    this.door.position.x = this.doorClosedX - this.doorOpen * 5.8;
    const open = this.doorOpen > 0.85;
    const idx = this.colliders.indexOf(this.doorCollider);
    if (open && idx >= 0) this.colliders.splice(idx, 1);
    if (!open && idx < 0) this.colliders.push(this.doorCollider);
  }

  // Ground height under a circle (x, z, radius) at or below maxY.
  groundAt(x, z, r, maxY) {
    let g = -Infinity;
    for (const c of this.colliders) {
      const b = c.box;
      if (b.max.y > maxY) continue;
      const nx = Math.max(b.min.x, Math.min(x, b.max.x)), nz = Math.max(b.min.z, Math.min(z, b.max.z));
      if ((nx - x) ** 2 + (nz - z) ** 2 < r * r * 0.5 && b.max.y > g) g = b.max.y;
    }
    return g;
  }
}

// Give a box world-scale UVs (metres / tile) so textures keep the same size on every box
// and line up across neighbouring boxes. (cx, cy, cz) = the box centre in the world.
function worldUV(geo, tile, cx, cy, cz) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx, y = p.getY(i) + cy, z = p.getZ(i) + cz;
    let u, v;
    if (Math.abs(n.getX(i)) > 0.5) { u = z * -Math.sign(n.getX(i)); v = y; }
    else if (Math.abs(n.getY(i)) > 0.5) { u = x; v = -z; }
    else { u = x * Math.sign(n.getZ(i)); v = y; }
    uv.setXY(i, u / tile, v / tile);
  }
  uv.needsUpdate = true;
}
