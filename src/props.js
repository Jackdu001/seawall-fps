// Swaps the gray boxes for Jack's downloaded models (plan section 5, Assets):
// each model is measured with a bounding box, turned upright/forwards, scaled to real size,
// and recoloured where the look calls for it. Colliders stay simple boxes.
import * as THREE from 'three';

const _box = new THREE.Box3(), _tmp = new THREE.Box3();

// Wrap a loaded scene so that it sits on y = 0, centred in x/z, turned by rotY.
// Returns { tpl, size } where size is the template's own bounding-box size.
export function makeTemplate(scene, { rotY = 0, hide = [], shadows = true } = {}) {
  const inner = scene;
  inner.traverse((o) => {
    if (!o.isMesh) return;
    if (hide.some((h) => o.name.includes(h))) o.visible = false;
    o.castShadow = shadows; o.receiveShadow = true;
    for (const m of [].concat(o.material)) makeSolid(m);
  });
  const turn = new THREE.Group();
  turn.rotation.y = rotY;
  turn.add(inner);
  const tpl = new THREE.Group();
  tpl.add(turn);
  tpl.updateMatrixWorld(true);
  visibleBox(tpl, _box);
  const c = _box.getCenter(new THREE.Vector3());
  turn.position.set(-c.x, -_box.min.y, -c.z);
  tpl.updateMatrixWorld(true);
  const size = visibleBox(tpl, new THREE.Box3()).getSize(new THREE.Vector3());
  return { tpl, size };
}

// Some downloaded models mark solid parts as see-through ("BLEND"). three.js then stops those parts
// hiding what is behind them, so containers looked see-through. Make them solid, with alpha used only
// as a clean cut-out (for sticker layers). Sticker layers sit on the body, so pull them slightly
// towards the camera to stop the two surfaces flickering through each other.
const STICKERS = ['UV_SET_02', 'Decor'];
function makeSolid(m) {
  if (!m.transparent || m.opacity < 0.5) return;
  m.transparent = false;
  m.depthWrite = true;
  m.alphaTest = 0.5;
  if (STICKERS.includes(m.name)) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; }
  m.needsUpdate = true;
}

function visibleBox(obj, out) {
  out.makeEmpty();
  obj.updateMatrixWorld(true);
  obj.traverse((o) => {
    if (!o.isMesh || !visibleChain(o)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    out.union(_tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  });
  return out;
}
function visibleChain(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }

// Fit a template into a level prop's box (w, h, d), at its position and turn.
// stretch: scale each axis to fill the box exactly; otherwise keep proportions.
function fitInto(t, prop, stretch) {
  const [w, h, d] = prop.size;
  const obj = t.tpl.clone(true);
  if (stretch) obj.scale.set(w / t.size.x, h / t.size.y, d / t.size.z);
  else obj.scale.setScalar(Math.min(w / t.size.x, h / t.size.y, d / t.size.z));
  obj.position.set(prop.pos[0], prop.pos[1], prop.pos[2]);
  obj.rotation.y = prop.rotY;
  return obj;
}

// Recolour copy: multiplies every material's colour (keeps the texture detail).
function tinted(t, color) {
  const tpl = t.tpl.clone(true);
  const cache = new Map();
  tpl.traverse((o) => {
    if (!o.isMesh) return;
    if (!cache.has(o.material)) {
      const m = o.material.clone();
      m.color.multiply(new THREE.Color(color));
      cache.set(o.material, m);
    }
    o.material = cache.get(o.material);
  });
  return { tpl, size: t.size };
}

export function applyProps(scene, level, models, env) {
  const T = {
    container: makeTemplate(models.container.scene, { rotY: Math.PI / 2 }),
    crate: makeTemplate(models.crate.scene),
    ammo_box: makeTemplate(models.ammo_box.scene),
    barrier: makeTemplate(models.barrier.scene),
  };
  const containerB = tinted(T.container, new THREE.Color(2.6, 1.15, 0.62)); // rust-red variant
  const placed = { container: [] };
  for (const p of level.props) {
    let t = T[p.kind];
    if (!t) continue;
    if (p.kind === 'container' && p.mesh.material === level.mats.container2) { t = containerB; p.variant = 'rust'; }
    const obj = fitInto(t, p, p.kind === 'container');
    scene.add(obj);
    p.mesh.visible = false;
    p.model = obj;
    if (p.collider) visibleBox(obj, p.collider.box); // collider = the model's real outline
    if (p.kind === 'container') placed.container.push(p);
  }

  // ---- decor: remove the gray crane and mast stand-ins, place the real models out on platforms
  for (const name of ['crane_a', 'crane_b', 'radar_a', 'radar_b', 'radar_c']) {
    for (const o of [...level.group.children]) if (o.name.startsWith(name)) level.group.remove(o);
    level.colliders = level.colliders.filter((c) => !c.name.startsWith(name));
  }
  const pad = level.mats.wall;
  const platform = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), pad);
    m.position.set(x, -1.3, z); m.receiveShadow = true; scene.add(m);
  };
  const crane = makeTemplate(models.crane.scene);
  const radar = makeTemplate(models.radar.scene);
  const place = (t, x, z, rotY, height, beaconGroup) => {
    const obj = t.tpl.clone(true);
    const s = height / t.size.y;
    obj.scale.setScalar(s);
    obj.position.set(x, 0, z);
    obj.rotation.y = rotY;
    scene.add(obj);
    const b = visibleBox(obj, new THREE.Box3());
    env.beacon(new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.25, (b.min.z + b.max.z) / 2), beaconGroup);
    return { obj, box: b };
  };
  const cA = place(crane, -41, -60, 0, 38, 0);
  const cB = place(crane, 41, -100, Math.PI, 38, 1);
  for (const c of [cA, cB]) platform((c.box.min.x + c.box.max.x) / 2, (c.box.min.z + c.box.max.z) / 2, c.box.max.x - c.box.min.x, c.box.max.z - c.box.min.z);
  const rA = place(radar, -42, -20, -Math.PI / 2, 17, 2);
  const rB = place(radar, 42, -16, Math.PI / 2, 14, 0);
  const rC = place(radar, -40, -118, -Math.PI / 3, 19, 1);
  for (const r of [rA, rB, rC]) platform((r.box.min.x + r.box.max.x) / 2, (r.box.min.z + r.box.max.z) / 2, 13, 13);

  // ---- the uplink bunker model: a long concrete structure that frames the uplink building
  const up = makeTemplate(models.uplink.scene, { rotY: Math.PI / 2 });
  const upObj = up.tpl.clone(true);
  upObj.scale.setScalar(44 / up.size.x);
  upObj.position.set(0, -2.2, -134);
  scene.add(upObj);
  const ub = visibleBox(upObj, new THREE.Box3());
  level.uplinkModelBox = ub;

  // red beacons on the uplink roof corners
  [[-13.6, -108.4], [13.6, -108.4], [-13.6, -119.6], [13.6, -119.6]].forEach(([x, z], i) => env.beacon(new THREE.Vector3(x, 9.2, z), i));
  return { containers: placed.container };
}

// ---------------- the enemy drone ----------------
// Jack's Buster Drone model, recoloured to the plan's look: red armoured body, glowing orange
// rotor rings, one red eye, a small hanging gun. Front turned to -Z.
export function makeDroneFactory(gltf, width = 2.4) {
  const scene = gltf.scene;
  const red = new THREE.Color(0.85, 0.05, 0.035);
  const t = makeTemplate(scene, { rotY: Math.PI, hide: ['Scheibe_Boden'] });
  const s = width / t.size.x;
  t.tpl.scale.setScalar(s);
  const root0 = new THREE.Group();
  root0.add(t.tpl);
  // Spinning fan blades: recentre each blade on its own middle so it turns in place.
  const blades = [];
  t.tpl.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) { m.transparent = false; m.alphaTest = 0.4; m.depthWrite = true; }
    if (o.name.includes('Turb_Blade')) {
      const g = o.geometry;
      g.computeBoundingBox();
      const c = g.boundingBox.getCenter(new THREE.Vector3());
      const sz = g.boundingBox.getSize(new THREE.Vector3());
      g.translate(-c.x, -c.y, -c.z);
      g.computeBoundingBox(); g.computeBoundingSphere();
      o.position.add(c.multiply(o.scale).applyQuaternion(o.quaternion));
      const axis = sz.x < sz.y && sz.x < sz.z ? new THREE.Vector3(1, 0, 0) : sz.y < sz.z ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
      o.userData.spinAxis = axis;
      blades.push(o.name);
    }
  });
  // Step 9 (shot-checker: rotors read pale cream, no glow): a thin glowing orange rim around each
  // fan housing, bright enough for bloom. The housing itself becomes a deep orange (below).
  root0.updateMatrixWorld(true);
  const rims = [];
  t.tpl.traverse((o) => {
    if (!o.isMesh || !o.name.includes('Turb_M')) return;
    const bb = new THREE.Box3().setFromObject(o);
    const c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
    const thin = sz.x < sz.y && sz.x < sz.z ? 'x' : sz.y < sz.z ? 'y' : 'z';
    const r = Math.max(...['x', 'y', 'z'].filter((k) => k !== thin).map((k) => sz[k])) / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.97, r * 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    if (thin === 'x') rim.rotation.y = Math.PI / 2; else if (thin === 'y') rim.rotation.x = Math.PI / 2;
    rim.position.copy(c);
    rim.name = 'rotor_rim';
    rims.push(rim);
  });
  // Hanging gun under the nose.
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.4, metalness: 0.8 });
  const gun = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 10), gunMat);
  barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.3;
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.36), gunMat);
  gun.add(barrel, housing);
  gun.position.set(0, -0.05, -0.55);
  const root = root0;
  root.add(gun, ...rims);
  return () => {
    const g = root.clone(true);
    // Per-drone materials so each one can flash white on its own.
    const body = [], rings = [], eyes = [], rims = [];
    g.traverse((o) => {
      if (!o.isMesh || o === undefined) return;
      if (o.name === 'rotor_rim') {
        // Over-bright saturated orange: blooms as orange instead of washing out to cream.
        o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.3, 0.03).multiplyScalar(4) });
        rims.push(o.material);
      } else if (o.name.includes('Turb_M')) {
        o.material = o.material.clone();
        o.material.map = null; // the cream texture showed through and washed the orange out
        o.material.color.setRGB(0.25, 0.05, 0.01);
        o.material.emissiveMap = null;
        o.material.emissive.setRGB(1.0, 0.24, 0.02);
        o.material.emissiveIntensity = 0.9;
        rings.push(o.material);
      } else if (o.name.includes('ILens')) {
        o.material = new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff1808, emissiveIntensity: 9 });
        eyes.push(o.material);
      } else if (o.material?.name === 'body') {
        o.material = o.material.clone();
        o.material.color.copy(red);
        // Step 9 (shot-checker: body read dark maroon at dusk): a soft red self-glow over the whole
        // body (the model's own glow map only lit small spots), so it reads red in the blue light.
        o.material.emissiveMap = null;
        o.material.emissive.setRGB(0.7, 0.04, 0.02);
        o.material.emissiveIntensity = 0.3;
        body.push(o.material);
      } else if (o.material?.name === 'material') {
        o.material = o.material.clone();
        o.material.color.setRGB(0.32, 0.33, 0.36);
        body.push(o.material);
      }
    });
    const rotors = [];
    g.traverse((o) => { if (o.userData.spinAxis) rotors.push(o); });
    const base = body.map((m) => m.color.clone());
    g.userData.rotors = rotors;
    g.userData.setFlash = (on) => body.forEach((m, i) => (on ? m.color.setRGB(6, 6, 6) : m.color.copy(base[i])));
    g.userData.setDead = () => {
      rings.forEach((m) => { m.emissiveIntensity = 0; m.color.set(0x111111); });
      rims.forEach((m) => m.color.set(0x161210));
      eyes.forEach((m) => { m.emissiveIntensity = 0; });
      body.forEach((m, i) => { m.color.copy(base[i]).multiplyScalar(0.25); m.emissiveIntensity = 0; });
      g.userData.rotors = [];
    };
    g.userData.debrisMat = body[0];
    return g;
  };
}
