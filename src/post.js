// Post-processing (plan section 5): RenderPass (world), RenderPass (first-person rifle, own depth),
// UnrealBloomPass (its blur chain runs at half resolution), OutputPass (ACES + sRGB), SMAA,
// then a light vignette and film grain.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const VignetteGrain = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.04 }, uVig: { value: 0.55 }, uRes: { value: new THREE.Vector2(1920, 1080) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; uniform float uVig; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - uVig * dot(d, d) * 1.9;
      float g = hash(floor(vUv * uRes) + floor(fract(uTime * 0.37) * 1000.0)) - 0.5;
      c.rgb += g * uGrain * (1.0 - 0.6 * dot(c.rgb, vec3(0.333)));
      gl_FragColor = c;
    }`,
};

export function makeComposer(renderer, scene, camera, viewScene, viewCamera) {
  const w = window.innerWidth, h = window.innerHeight;
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(1);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  const vp = new RenderPass(viewScene, viewCamera);
  vp.clear = false;
  vp.clearDepth = true;
  composer.addPass(vp);
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.45, 0.5, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const smaa = new SMAAPass();
  composer.addPass(smaa);
  const fx = new ShaderPass(VignetteGrain);
  fx.uniforms.uRes.value.set(w, h);
  composer.addPass(fx);
  return {
    composer, bloom, fx,
    render(time) { fx.uniforms.uTime.value = time; composer.render(); },
    setSize(W, H) { composer.setSize(W, H); fx.uniforms.uRes.value.set(W, H); },
  };
}
