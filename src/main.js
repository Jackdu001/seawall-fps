// Seawall FPS entry point.
// Step 1 placeholder: a spinning box proves three.js + Vite + WebGL work.
// The real game is built in step 4 (milestones M1 to M4).
import * as THREE from 'three';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1); // plan section 5: pixel ratio capped at 1
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a2a3f);
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 1.5, 4);

const box = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x888888 })
);
box.position.y = 1.5;
scene.add(box);
scene.add(new THREE.HemisphereLight(0xaaccff, 0x111111, 2));

// Log which GPU WebGL is using (plan 6.3: must mention NVIDIA / RTX 4070).
const gl = renderer.getContext();
const info = gl.getExtension('WEBGL_debug_renderer_info');
const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
console.log('[GPU]', gpu);
window.__gpu = gpu;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop((t) => {
  box.rotation.y = t / 1000;
  renderer.render(scene, camera);
});
