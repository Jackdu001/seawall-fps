// Mood and atmosphere (plan section 2): blue-dusk sky from the HDRI tinted steel-blue, sea fog,
// dark sea with two scrolling normal maps, rain, drifting mist, floodlights with light shafts,
// warm work lamps, blinking red beacons, and the wet-deck puddle shader.
import * as THREE from 'three';
import { mulberry32 } from './rng.js';

export const FOG_DENSITY = 0.011; // step 9: Jack chose the first-fix level (was 0.0145; tried 0.0085 and 0.0055, then went back to 0.011).
const deco = mulberry32(4242); // decoration-only random numbers (keeps the game RNG untouched)

export class Env {
  constructor(renderer, scene, hdr) {
    this.scene = scene;
    this.time = 0;
    this.fogColor = new THREE.Color(0x1f2d40);
    scene.fog = new THREE.FogExp2(this.fogColor, FOG_DENSITY);
    scene.background = this.fogColor;

    // --- sky dome: the HDRI tinted steel-blue, blended into the fog colour at the horizon
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { hdr: { value: hdr }, tint: { value: new THREE.Color(0.33, 0.5, 1.0) }, exposure: { value: 0.32 }, fogColor: { value: this.fogColor } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D hdr; uniform vec3 tint; uniform float exposure; uniform vec3 fogColor; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
          vec3 c = texture2D(hdr, uv).rgb * tint * exposure;
          c = mix(fogColor, c, smoothstep(0.0, 0.32, d.y)); // step 9: first-fix level (tried 0.2 and 0.1)
          gl_FragColor = vec4(c, 1.0);
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), this.skyMat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    // Environment map for reflections: render the same tinted sky into a PMREM cube.
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), this.skyMat));
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envMap = pmrem.fromScene(envScene, 0, 0.1, 500).texture;
    pmrem.dispose();
    scene.environment = this.envMap;
    scene.environmentIntensity = 0.85;

    // --- base lights
    scene.add(new THREE.HemisphereLight(0x6f8fb8, 0x0c1118, 0.35));
    const moon = new THREE.DirectionalLight(0xa8c0e8, 0.7);
    moon.position.set(-40, 70, 30);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.bias = -0.0004;
    moon.shadow.normalBias = 0.03;
    Object.assign(moon.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 220 });
    moon.target.position.set(0, 0, -60);
    scene.add(moon, moon.target);
    this.moon = moon;

    this.beaconMats = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff1a0a, emissiveIntensity: 6 }));
    this.beaconGeo = new THREE.SphereGeometry(0.2, 12, 8);
    this.shafts = [];
    this.buildSea();
    this.buildRain();
    this.buildMist();
  }

  // ---------------- sea ----------------
  buildSea() {
    const n = waterNormals(256);
    n.repeat.set(140, 140);
    const mat = new THREE.MeshStandardMaterial({ color: 0x03080e, roughness: 0.09, metalness: 0.0, normalMap: n, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.2 });
    const off1 = { value: new THREE.Vector2() }, off2 = { value: new THREE.Vector2() };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uOff1 = off1; sh.uniforms.uOff2 = off2;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uOff1; uniform vec2 uOff2;')
        .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
          `vec3 n1 = texture2D( normalMap, vNormalMapUv + uOff1 ).xyz * 2.0 - 1.0;
           vec3 n2 = texture2D( normalMap, vNormalMapUv * 1.73 + uOff2 ).xyz * 2.0 - 1.0;
           vec3 mapN = normalize( vec3( n1.xy + n2.xy, n1.z * n2.z ) );`);
    };
    this.seaOffsets = [off1, off2];
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), mat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -2.2;
    sea.receiveShadow = false;
    this.scene.add(sea);
    this.sea = sea;
  }

  // ---------------- rain: line streaks moved in the vertex shader, wrapped around the camera ----------------
  buildRain() {
    const N = 4200; // step 9 (Jack: too rainy): was 9000
    const seed = new Float32Array(N * 2 * 3), end = new Float32Array(N * 2), pos = new Float32Array(N * 2 * 3);
    for (let i = 0; i < N; i++) {
      const s = [deco(), deco(), deco()];
      for (let k = 0; k < 2; k++) { seed.set(s, (i * 2 + k) * 3); end[i * 2 + k] = k; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.rainMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(44, 26, 44) }, uVel: { value: new THREE.Vector3(2.0, -21, 1.0) }, uColor: { value: new THREE.Color(0.55, 0.65, 0.8) }, uOpacity: { value: 0.2 } },
      vertexShader: `
        uniform float uTime; uniform vec3 uCam; uniform vec3 uBox; uniform vec3 uVel;
        attribute vec3 aSeed; attribute float aEnd; varying float vA;
        void main(){
          vec3 p = aSeed * uBox + uVel * uTime * (0.85 + 0.3 * aSeed.x);
          p = uCam + mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
          p -= normalize(uVel) * 0.38 * aEnd;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float dist = -mv.z;
          vA = (1.0 - aEnd) * smoothstep(2.0, 4.0, dist) * (1.0 - smoothstep(10.0, 22.0, dist)); // none in the first 2 m
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(uColor, vA * uOpacity); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    this.rain = new THREE.LineSegments(geo, this.rainMat);
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);
  }

  // ---------------- mist: big soft sprites drifting low over the deck and the sea ----------------
  buildMist() {
    const tex = softCloudTexture(256);
    this.mist = [];
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, color: 0x8aa0b8, transparent: true, opacity: 0.04 + deco() * 0.05, depthWrite: false, fog: true });
      const s = new THREE.Sprite(mat);
      const w = 22 + deco() * 18;
      s.scale.set(w, w * 0.35, 1);
      s.position.set(-60 + deco() * 120, 1.2 + deco() * 3.5, -140 + deco() * 150);
      s.userData.v = 0.25 + deco() * 0.5;
      this.scene.add(s);
      this.mist.push(s);
    }
  }

  // ---------------- lights ----------------
  // Floodlight on a pole: cool blue-white spot light, glowing lamp head and a soft light shaft.
  flood(x, z, h, tx, tz, { shadow = false, intensity = 520, color = 0xd4e4ff, poleMat } = {}) {
    const head = new THREE.Vector3(x, h, z), target = new THREE.Vector3(tx, 0, tz);
    if (poleMat) {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.28), poleMat);
      pole.position.set(x, h / 2, z); pole.castShadow = true; this.scene.add(pole);
    }
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: 9 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 0.6), lampMat);
    lamp.position.copy(head);
    lamp.lookAt(target);
    this.scene.add(lamp);
    const spot = new THREE.SpotLight(color, intensity, 70, 0.62, 0.6, 1.6);
    spot.position.copy(head);
    spot.target.position.copy(target);
    if (shadow) {
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.bias = -0.0005;
      spot.shadow.normalBias = 0.03;
      spot.shadow.camera.near = 1; spot.shadow.camera.far = 60;
    }
    this.scene.add(spot, spot.target);
    this.addShaft(head, target, color, 0.62);
    return spot;
  }

  addShaft(head, target, color, angle) {
    const dir = new THREE.Vector3().subVectors(target, head);
    const len = dir.length() * 1.05;
    const geo = new THREE.CylinderGeometry(0.35, Math.tan(angle) * len * 0.8, len, 24, 1, true);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0.07 }, uFog: { value: FOG_DENSITY } },
      vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV; varying float vDist;
        void main(){ vH = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uFog; varying float vH; varying vec3 vN; varying vec3 vV; varying float vDist;
        void main(){
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
          float a = edge * pow(vH, 1.6) * uOpacity * exp(-pow(vDist * uFog, 2.0)) * smoothstep(0.5, 3.0, vDist);
          gl_FragColor = vec4(uColor, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    });
    const cone = new THREE.Mesh(geo, mat);
    cone.position.copy(head).addScaledVector(dir, 0.5 * 1.05);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize().negate());
    this.scene.add(cone);
    this.shafts.push(cone);
  }

  // Warm orange work lamp: small glowing housing plus a short-range point light.
  workLamp(x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff8a30, emissiveIntensity: 4 }));
    m.position.set(x, y, z);
    this.scene.add(m);
    const l = new THREE.PointLight(0xff9440, 22, 15, 1.8);
    l.position.set(x, y - 0.3, z);
    this.scene.add(l);
    return l;
  }

  beacon(pos, group = 0) {
    const b = new THREE.Mesh(this.beaconGeo, this.beaconMats[group % 3]);
    b.position.copy(pos);
    this.scene.add(b);
    return b;
  }

  update(dt, camera) {
    this.time += dt;
    const t = this.time;
    this.sky.position.copy(camera.position);
    this.seaOffsets[0].value.set(t * 0.012, t * 0.004);
    this.seaOffsets[1].value.set(-t * 0.008, t * 0.011);
    this.rainMat.uniforms.uTime.value = t;
    wetTime.value = t;
    this.rainMat.uniforms.uCam.value.copy(camera.position);
    for (const s of this.mist) { s.position.x += s.userData.v * dt; if (s.position.x > 70) s.position.x -= 140; }
    this.beaconMats.forEach((m, i) => { m.emissiveIntensity = Math.sin(t * 3.4 + i * 2.1) > 0.35 ? 9 : 0.3; });
  }
}

// ---------------- wet deck ----------------
// Darker albedo and near-mirror roughness inside a world-space puddle mask, slightly wet everywhere.
// Step 9 round 4 (Jack: "put some water on the ground"): more and bigger puddles, a glossier deck
// between them, and rain-drop ripple rings in the puddles. All done in the deck's own shader (no ray
// tracing, no extra passes): the ripples only bend the surface normal, so lamps and sky glint in them.
const wetTime = { value: 0 };
const RIPPLES = `
  float wetHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // Sum of expanding rings, one drop per cell per cycle; returns the slope (gradient) on the ground.
  vec2 wetRipples(vec2 p, float t) {
    vec2 g = vec2(0.0);
    for (int k = 0; k < 2; k++) {
      vec2 q = p + float(k) * vec2(0.37, 0.61);
      vec2 c = floor(q), f = fract(q);
      float h = wetHash(c + float(k) * 7.0);
      vec2 o = vec2(wetHash(c + 3.1), wetHash(c + 5.7)) * 0.6 + 0.2;
      float ph = fract(t * 0.9 + h);
      vec2 d = f - o; float r = length(d);
      float ring = r - ph * 0.5;
      float amp = (1.0 - ph) * smoothstep(0.0, 0.06, ph) * exp(-abs(ring) * 22.0);
      g += d / (r + 1e-4) * cos(ring * 45.0) * amp;
    }
    return g;
  }`;
export function makeWet(material, puddleTex, scale = 1 / 22) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.puddleMap = { value: puddleTex };
    sh.uniforms.uWetTime = wetTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying float vUp;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vUp = normalize(mat3(modelMatrix) * normal).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos; varying float vUp; uniform sampler2D puddleMap; uniform float uWetTime;\n${RIPPLES}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // round 4: about twice the deck under water. round 5: a narrow edge band (0.35-0.41, was
        // 0.30-0.52) so puddles have crisp edges instead of soft pale smudges that read as snow.
        float pud = smoothstep(0.35, 0.41, texture2D(puddleMap, vWPos.xz * ${scale.toFixed(5)}).r) * step(0.9, vUp);
        diffuseColor.rgb *= mix(0.58, 0.34, pud); // puddles: round 2 0.42, round 5 0.34 (dark water; the lamp glints now carry them)`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor * 0.42, 0.06, pud); // round 4: glossier deck (was * 0.55) and puddles (was 0.07)`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, pud * 0.9));
        // Rain-drop rings, faded out with distance so they never shimmer far away. round 5: stronger
        // close to the player, and a faint film of rings on the wet deck between puddles too.
        float wetNear = 1.0 - smoothstep(6.0, 24.0, length(vViewPosition));
        vec2 wetG = wetRipples(vWPos.xz * 3.0, uWetTime) * mix(0.25, 0.5, pud) * wetNear * mix(1.6, 1.0, smoothstep(3.0, 10.0, length(vViewPosition)));
        normal = normalize(normal + (viewMatrix * vec4(wetG.x, 0.0, wetG.y, 0.0)).xyz);`)
      // round 4: stronger sky reflection on the wet deck, much stronger in the puddles, so the water
      // shows as shiny patches away from the lamps too (at night a wet floor mostly mirrors the sky).
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        radiance *= mix(1.3, 2.2, pud); // puddles: round 4 2.8 washed them out to a pale sky grey, round 5 2.2`);
  };
  material.customProgramCacheKey = () => 'wetdeck';
  return material;
}

// Tileable puddle mask: soft blobs drawn with wrap-around, white = water.
export function puddleTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const x = deco() * size, y = deco() * size, r = (0.03 + deco() * 0.09) * size;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(x + ox, y + oy, r * (1 + deco()), r, deco() * 3, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// Tileable water normal map from a sum of sine waves with whole-number frequencies.
function waterNormals(size) {
  const r = mulberry32(99);
  const waves = [];
  for (let i = 0; i < 28; i++) {
    const kx = Math.round((r() - 0.5) * 24), ky = Math.round((r() - 0.5) * 24);
    if (!kx && !ky) continue;
    waves.push([kx, ky, r() * Math.PI * 2, 1 / Math.hypot(kx, ky)]);
  }
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const [kx, ky, ph, a] of waves) v += a * Math.sin(2 * Math.PI * (kx * x + ky * y) / size + ph);
    h[y * size + x] = v;
  }
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2, dy = (at(x, y + 1) - at(x, y - 1)) * 2.2;
    const l = Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    data[i] = (-dx / l * 0.5 + 0.5) * 255; data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; data[i + 2] = (1 / l * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function softCloudTexture(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  for (let i = 0; i < 30; i++) {
    const x = size * (0.25 + deco() * 0.5), y = size * (0.35 + deco() * 0.3), r = size * (0.12 + deco() * 0.2);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.18)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, size, size);
  }
  // fade every edge to zero so no sprite border shows
  const mask = g.createRadialGradient(size / 2, size / 2, size * 0.2, size / 2, size / 2, size * 0.5);
  mask.addColorStop(0, 'rgba(0,0,0,1)'); mask.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = mask; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
