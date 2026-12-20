// Stencilled markings made on a canvas: short codes in off-white or yellow, with stencil
// bridges cut through the round letters and worn, chipped paint. All designs are our own.
import * as THREE from 'three';
import { mulberry32 } from './rng.js';

const OFF_WHITE = '#e6e1cf', YELLOW = '#e8b81f';
const BRIDGED = new Set('0468ABDOPQR9'.split(''));

export function stencilTexture(text, { color = OFF_WHITE, seed = 1, px = 220 } = {}) {
  const rnd = mulberry32(seed * 7919 + text.length);
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `${px}px Impact, "Arial Black", sans-serif`;
  g.font = font;
  const spacing = px * 0.08;
  const widths = [...text].map((ch) => g.measureText(ch).width);
  const w = Math.ceil(widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1) + px * 0.4);
  const h = Math.ceil(px * 1.25);
  c.width = w; c.height = h;
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  let x = px * 0.2;
  [...text].forEach((ch, i) => {
    g.globalCompositeOperation = 'source-over';
    g.fillText(ch, x, h / 2);
    if (BRIDGED.has(ch)) {
      // stencil bridge: a thin vertical gap through the middle of the letter
      g.globalCompositeOperation = 'destination-out';
      g.fillRect(x + widths[i] / 2 - px * 0.03, h * 0.1, px * 0.06, h * 0.8);
    }
    x += widths[i] + spacing;
  });
  // Wear: chipped flecks, a few scratches and patchy fading.
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (w * h) / 220; i++) {
    g.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.7})`;
    const r = 0.6 + rnd() * px * 0.025;
    g.beginPath(); g.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,0.8)';
  for (let i = 0; i < 6; i++) {
    g.lineWidth = 1 + rnd() * 2;
    g.beginPath(); const sx = rnd() * w, sy = rnd() * h; g.moveTo(sx, sy); g.lineTo(sx + (rnd() - 0.5) * w * 0.4, sy + (rnd() - 0.5) * h * 0.6); g.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const gx = rnd() * w, gy = rnd() * h, gr = px * (0.3 + rnd() * 0.6);
    const grd = g.createRadialGradient(gx, gy, 0, gx, gy, gr);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { tex: t, aspect: w / h };
}

// A decal plane. `height` in metres; width follows the text. normal = which way it faces.
export function stencil(text, { height = 1, color = OFF_WHITE, seed = 1, opacity = 0.9 } = {}) {
  const { tex, aspect } = stencilTexture(text, { color, seed });
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity, roughness: 0.75, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), mat);
  m.receiveShadow = true;
  m.renderOrder = 1;
  return m;
}

export const COLORS = { OFF_WHITE, YELLOW };

// Place all the level's markings. `level` gives the positions of buildings and walls.
export function addMarkings(scene, level) {
  const add = (text, opts, pos, rot) => {
    const m = stencil(text, opts);
    m.position.set(...pos);
    m.rotation.set(...rot, 'YXZ');
    scene.add(m);
    return m;
  };
  const FLOOR = [-Math.PI / 2, 0]; // rotation.x, applied with rotation.y via YXZ order below
  const floor = (text, opts, x, z, yaw = 0) => add(text, opts, [x, 0.012, z], [FLOOR[0], yaw, 0]);
  // Floor codes (readable when walking north).
  floor('R/7', { height: 1.9, color: YELLOW, seed: 2 }, 3.5, -9);
  floor('N-04', { height: 1.6, color: OFF_WHITE, seed: 3 }, -5, -45);
  floor('51', { height: 3.2, color: OFF_WHITE, seed: 4 }, 15, -58);
  floor('S-07', { height: 1.5, color: YELLOW, seed: 5 }, -1, -88);
  floor('>>> UPLINK', { height: 1.1, color: YELLOW, seed: 6 }, 0, -99);
  floor('W2', { height: 1.4, color: OFF_WHITE, seed: 7 }, 24, -40);
  // Uplink building front (faces south, +Z).
  const fz = level.uplinkFrontZ + 0.03;
  add('RELAY 07', { height: 1.3, seed: 8 }, [0, 7.0, fz], [0, 0, 0]);
  add('UPLINK', { height: 1.6, color: YELLOW, seed: 9 }, [-8.6, 5.6, fz], [0, 0, 0]);
  add('U-1', { height: 1.2, seed: 10 }, [8.6, 5.8, fz], [0, 0, 0]);
  const doorCode = stencil('07', { height: 2.2, color: YELLOW, seed: 11 });
  doorCode.position.set(1.2, 2.6 - level.doorH / 2, 0.17);
  level.door.add(doorCode);
  // Sea-wall parapets, inner faces.
  [[-30, -20, 'SW-1'], [-30, -64, 'SW-3'], [30, -30, 'SW-2'], [30, -76, 'SW-4']].forEach(([x, z, t], i) => {
    add(t, { height: 0.6, seed: 20 + i }, [x + (x < 0 ? 0.02 : -0.02), 0.55, z], [0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]);
  });
}

// Fresh paint patches with our own codes over the long sides of every container
// (this covers the logo printed on the downloaded container model).
let patchAlpha = null;
function patchAlphaTexture() {
  if (patchAlpha) return patchAlpha;
  const rnd = mulberry32(777);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(14, 12, 484, 232);
  // ragged brush edges
  g.fillStyle = '#000';
  for (let i = 0; i < 260; i++) {
    const edge = rnd() * 4 | 0, t = rnd();
    const x = edge === 0 ? t * 512 : edge === 1 ? t * 512 : edge === 2 ? 8 + rnd() * 14 : 490 + rnd() * 14;
    const y = edge === 0 ? 6 + rnd() * 14 : edge === 1 ? 236 + rnd() * 14 : t * 256;
    g.beginPath(); g.arc(x, y, 2 + rnd() * 7, 0, Math.PI * 2); g.fill();
  }
  patchAlpha = new THREE.CanvasTexture(c);
  patchAlpha.colorSpace = THREE.NoColorSpace;
  return patchAlpha;
}

export function containerCodes(scene, containers) {
  const codes = ['C-12', 'N-04', 'R/7', 'SW-07', 'K-31', '51', 'D-9', 'RL-2'];
  const patchMats = {
    blue: new THREE.MeshStandardMaterial({ color: 0x1a2740, roughness: 0.55, metalness: 0.35, alphaMap: patchAlphaTexture(), transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    rust: new THREE.MeshStandardMaterial({ color: 0x3e1c12, roughness: 0.55, metalness: 0.35, alphaMap: patchAlphaTexture(), transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  // Faded touch-up paint just behind the code (the logo itself is now removed from the model's texture).
  const patchGeo = new THREE.PlaneGeometry(3.4, 1.5);
  containers.forEach((p, i) => {
    const [, h, d] = p.size;
    const turned = Math.abs(Math.sin(p.rotY)) > 0.7;
    for (const side of [1, -1]) {
      const g = new THREE.Group();
      const patch = new THREE.Mesh(patchGeo, patchMats[p.variant === 'rust' ? 'rust' : 'blue']);
      patch.renderOrder = 1;
      const code = stencil(codes[i % codes.length], { height: 0.95, color: i % 3 ? OFF_WHITE : YELLOW, seed: 40 + i });
      code.position.z = 0.01;
      code.renderOrder = 2;
      g.add(patch, code);
      const off = d / 2 + 0.07;
      const [x, y, z] = p.pos;
      if (turned) { g.position.set(x + side * off, y + h * 0.56, z); g.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { g.position.set(x, y + h * 0.56, z + side * off); g.rotation.y = side > 0 ? 0 : Math.PI; }
      scene.add(g);
    }
  });
}
