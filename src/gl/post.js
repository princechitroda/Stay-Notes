import * as THREE from 'three';
import { createPass, createTarget } from './lib/fullscreen.js';

const LEVELS = 5;

const DOWN = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uSource; uniform vec2 uTexel; uniform float uThreshold;
vec3 tap(vec2 o) { return min(texture2D(uSource, vUv + o * uTexel).rgb, vec3(12.0)); }
void main() {
  vec3 c = tap(vec2(0.0)) * 4.0 + tap(vec2(-1, -1)) + tap(vec2(1, -1)) + tap(vec2(-1, 1)) + tap(vec2(1, 1));
  c /= 8.0;
  if (uThreshold > 0.0) {
    float peak = max(c.r, max(c.g, c.b));
    // Highlights share one soft ceiling, so a tiny hot spot cannot tint its surroundings.
    c *= smoothstep(uThreshold, uThreshold * 1.9, peak) / (1.0 + peak * 0.4);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const UP = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uSource, uBelow; uniform vec2 uTexel;
vec3 tap(float x, float y) { return texture2D(uBelow, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
  vec3 c = tap(-2.0, 0.0) + tap(2.0, 0.0) + tap(0.0, -2.0) + tap(0.0, 2.0);
  c += 2.0 * (tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0));
  gl_FragColor = vec4(texture2D(uSource, vUv).rgb + c / 12.0 * 0.85, 1.0);
}`;

const FINISH = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uSource, uGlow; uniform float uBloom, uGrain, uFrame;
void main() {
  gl_FragColor = vec4(texture2D(uSource, vUv).rgb + texture2D(uGlow, vUv).rgb * uBloom, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Grain sits in the mid tones, like film, and also hides banding in the dark gradients.
  float luma = luminance(gl_FragColor.rgb);
  float grain = rand(vUv * 0.7 + fract(uFrame * 0.618)) - 0.5;
  gl_FragColor.rgb += grain * uGrain * (0.35 + 2.0 * luma * (1.0 - luma));
}`;

/** Bloom and film grain. The scene is drawn into `target`, then finished onto the canvas. */
export function createPost({ samples }) {
  const target = createTarget({ depthBuffer: true, samples });
  const mips = Array.from({ length: LEVELS }, () => ({ down: createTarget(), up: createTarget() }));
  const down = createPass({ fragmentShader: DOWN, uniforms: { uSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } } });
  const up = createPass({ fragmentShader: UP, uniforms: { uSource: { value: null }, uBelow: { value: null }, uTexel: { value: new THREE.Vector2() } } });
  const finish = createPass({
    fragmentShader: FINISH,
    toCanvas: true,
    uniforms: { uSource: { value: target.texture }, uGlow: { value: mips[0].up.texture }, uBloom: { value: 0 }, uGrain: { value: 0.036 }, uFrame: { value: 0 } },
  });
  const texel = (pass, t) => pass.uniforms.uTexel.value.set(1 / t.width, 1 / t.height);

  return {
    target,
    compile: (renderer) => Promise.all([down.compile(renderer, mips[0].down), up.compile(renderer, mips[0].up), finish.compile(renderer, null)]),
    resize(width, height) {
      target.setSize(width, height);
      mips.forEach(({ down: d, up: u }, i) => {
        const w = Math.max(1, width >> (i + 2));
        const h = Math.max(1, height >> (i + 2));
        d.setSize(w, h);
        u.setSize(w, h);
      });
    },
    render(renderer, bloom, moving) {
      let source = target;
      mips.forEach(({ down: to }, i) => {
        down.uniforms.uSource.value = source.texture;
        down.uniforms.uThreshold.value = i ? 0 : 1.05;
        texel(down, source);
        down.render(renderer, to);
        source = to;
      });
      let below = mips[LEVELS - 1].down;
      for (let i = LEVELS - 2; i >= 0; i--) {
        up.uniforms.uSource.value = mips[i].down.texture;
        up.uniforms.uBelow.value = below.texture;
        texel(up, below);
        up.render(renderer, mips[i].up);
        below = mips[i].up;
      }
      finish.uniforms.uBloom.value = bloom;
      if (moving) finish.uniforms.uFrame.value = (finish.uniforms.uFrame.value + 1) % 64;
      finish.render(renderer, null);
    },
    dispose() {
      target.dispose();
      mips.forEach((m) => {
        m.down.dispose();
        m.up.dispose();
      });
      [down, up, finish].forEach((p) => p.dispose());
    },
  };
}
