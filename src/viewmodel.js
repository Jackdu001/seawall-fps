// The first-person rifle, drawn in its own small scene after the world (with a fresh depth
// buffer) so it never pokes into walls. Jack's rifle model, muzzle turned to -Z.
import * as THREE from 'three';

const PANEL_LUM = [0.25, 0.5]; // linear brightness range that counts as a light armour plate

export class ViewModel {
  constructor(gltf, envMap) {
    this.scene = new THREE.Scene();
    this.scene.environment = envMap;
    this.scene.environmentIntensity = 0.7;
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.01, 20);
    this.scene.add(new THREE.HemisphereLight(0x9ab4dc, 0x14181e, 0.6));
    const key = new THREE.DirectionalLight(0xd8e6ff, 1.6);
    key.position.set(-1, 2, 1.5);
    const rim = new THREE.DirectionalLight(0xff9a50, 0.8);
    rim.position.set(2, 0.5, -1);
    this.scene.add(key, rim);

    const model = gltf.scene;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      const m = o.material;
      // Gunmetal body with a cyan energy glow on the emissive parts.
      if (m.emissiveMap) { m.emissive.setRGB(0.25, 0.85, 1.0); m.emissiveIntensity = 1.2; }
      m.envMapIntensity = 1.0;
      // Step 9 round 2 (plan: orange-red armour panels): the model's light-grey plates reflected the
      // blue dusk and read as dark blue. Tint the light, grey (unsaturated) texels orange-red and make
      // them less metallic so the colour shows; dark gunmetal parts and coloured details stay as they are.
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <map_fragment>', `#include <map_fragment>
            float rLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            float rSat = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b) - min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
            float rPanel = smoothstep(${PANEL_LUM[0].toFixed(2)}, ${PANEL_LUM[1].toFixed(2)}, rLum) * (1.0 - smoothstep(0.08, 0.2, rSat));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.17, 0.05) * (0.55 + 0.6 * rLum), rPanel);`)
          .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
            metalnessFactor = mix(metalnessFactor, 0.25, rPanel);`)
          // The model's glowing lines and scope dots are green in its texture: show them as cyan energy.
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            float eGlow = max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b));
            totalEmissiveRadiance = vec3(0.25, 0.85, 1.0) * eGlow * 1.5;`);
      };
      m.customProgramCacheKey = () => 'rifle-panels';
    });
    // Measure, turn (muzzle to -Z), scale to 0.95 m long, and centre.
    const turn = new THREE.Group();
    turn.rotation.y = 0; // the coil barrel already points to -Z
    turn.add(model);
    const holder = new THREE.Group();
    holder.add(turn);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder, true);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    turn.position.sub(c);
    const s = 0.95 / size.z;
    holder.scale.setScalar(s);
    this.length = 0.95;
    // A small cyan energy cell on the side (plan: "a glowing cyan energy cell or strip").
    const cell = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.16), new THREE.MeshStandardMaterial({ color: 0x062028, emissive: 0x38e0ff, emissiveIntensity: 5 }));
    cell.position.set(size.x * s * 0.5 + 0.004, 0.0, 0.05);
    this.rig = new THREE.Group();   // sway / kick / bob are applied here
    this.rig.add(holder, cell);
    this.base = new THREE.Vector3(0.23, -0.23, -0.52);
    this.rig.position.copy(this.base);
    this.scene.add(this.rig);
    this.swayT = 0;
    this.lookPrev = null;
    this.lag = new THREE.Vector2();
  }

  resize(aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }

  // Muzzle position in view space (front tip of the rifle), for tracers and flashes.
  muzzleView(out = new THREE.Vector3()) { return out.copy(this.rig.position).add(new THREE.Vector3(0, 0.035, -this.length * 0.56)); }

  update(dt, player, rifle) {
    const speedK = Math.min(1, player.moveSpeed / 5.2) * (player.onGround ? 1 : 0.3);
    this.swayT += dt * (4 + 4 * speedK);
    // Look lag: the rifle trails a little behind fast mouse turns.
    const look = new THREE.Vector2(player.yaw, player.pitch);
    if (this.lookPrev) {
      const d = look.clone().sub(this.lookPrev);
      this.lag.x = THREE.MathUtils.clamp(this.lag.x + d.x * 0.6, -0.05, 0.05);
      this.lag.y = THREE.MathUtils.clamp(this.lag.y + d.y * 0.6, -0.04, 0.04);
    }
    this.lookPrev = look;
    this.lag.multiplyScalar(Math.exp(-dt * 10));
    const k = rifle.kick;
    const reload = rifle.reloading > 0 ? Math.sin(Math.PI * (1 - rifle.reloading / 1.6)) : 0;
    this.rig.position.set(
      this.base.x + Math.sin(this.swayT) * 0.012 * speedK + this.lag.x * 0.4,
      this.base.y + Math.abs(Math.cos(this.swayT)) * -0.012 * speedK - reload * 0.12 + this.lag.y * 0.4,
      this.base.z + k * 0.06,
    );
    this.rig.rotation.set(k * 0.06 + reload * 0.5, this.lag.x * 1.5, reload * 0.4);
  }
}
