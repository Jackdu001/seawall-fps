// Loads every model, PBR texture set and the dusk HDRI once, before the game starts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export const MODELS = ['rifle', 'drone', 'crane', 'radar', 'container', 'uplink', 'crate', 'ammo_box', 'barrier'];
export const PBR = ['concrete_floor_worn_001', 'concrete_wall_008', 'painted_metal_shutter', 'rusty_metal_02', 'metal_plate', 'asphalt_02', 'metal_grate_rusty'];
export const assets = { models: {}, tex: {}, hdr: null };

export async function loadAll(onProgress) {
  const gltf = new GLTFLoader(), texLoader = new THREE.TextureLoader();
  const total = MODELS.length + PBR.length * 4 + 1;
  let done = 0;
  const tick = () => onProgress?.(++done / total);
  const jobs = [];
  for (const m of MODELS) jobs.push(gltf.loadAsync(`/models/${m}/model.glb`).then((g) => { assets.models[m] = g; tick(); }));
  for (const p of PBR) {
    const set = (assets.tex[p] = {});
    for (const [slot, file, srgb] of [['map', 'diff', true], ['normalMap', 'nor_gl', false], ['roughnessMap', 'rough', false], ['aoMap', 'ao', false]]) {
      jobs.push(texLoader.loadAsync(`/textures/${p}/${file}_2k.jpg`).then((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        set[slot] = t;
        tick();
      }));
    }
  }
  jobs.push(new HDRLoader().loadAsync('/hdri/qwantani_dusk_2_puresky_2k.hdr').then((t) => { assets.hdr = t; tick(); }));
  await Promise.all(jobs);
  return assets;
}

// A MeshStandardMaterial from one Poly Haven texture set. Textures repeat in world units
// because level boxes get world-scale UVs (see level.js), so `tile` = metres per texture repeat.
export function pbr(name, opts = {}, tile = 2) {
  const t = assets.tex[name];
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, aoMap: t.aoMap, ...opts });
  m.userData.tile = tile;
  return m;
}
