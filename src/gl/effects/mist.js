import * as THREE from 'three';
import { ADD_LIGHT } from '../lib/glsl.js';

/** Fine perfume mist leaving the atomiser. Positions are a function of time, so nothing is simulated on the CPU. */
export function createMist({ full }) {
  const count = full ? 1400 : 500;
  const seeds = new Float32Array(count * 4);
  let s = 5;
  for (let i = 0; i < seeds.length; i++) seeds[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const uniforms = { uTime: { value: 0 }, uAmount: { value: 0 }, uPixels: { value: 1 }, uTint: { value: new THREE.Color() } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: full ? {} : { DIRECT: 1 },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      attribute vec4 seed;
      uniform float uTime, uAmount, uPixels;
      varying float vAlpha;
      // The curl of a smooth potential: it swirls without ever bunching up.
      vec3 curl(vec3 p) {
        return vec3(
          cos(p.y * 1.7 + p.z) * 1.7 + sin(p.z * 1.3 - p.x) * 1.3,
          cos(p.z * 1.5 + p.x) * 0.9 + sin(p.x * 1.9 - p.y) * 0.8,
          cos(p.x * 1.6 + p.y) * 1.6 + sin(p.y * 1.2 - p.z) * 1.2);
      }
      void main() {
        float life = fract(seed.x + uTime * mix(0.05, 0.11, seed.y));
        float cloud = step(0.93, seed.w);
        float a = seed.z * PI2;
        float open = life * mix(0.25, 1.0, seed.w);
        vec3 p = vec3(-0.55 * life, 0.25 * life + 2.1 * pow(life, 1.25), 0.45 * sqrt(life));
        p += vec3(cos(a), 0.35 * sin(a * 2.0), sin(a)) * open * 0.75;
        vec3 q = p * 1.1 + vec3(0.0, -uTime * 0.16, seed.y);
        p += curl(q) * 0.13 * life + curl(q * 2.3 + 4.0) * 0.05 * life;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        float size = mix(mix(0.010, 0.028, seed.y), 0.55 + 0.6 * life, cloud);
        gl_PointSize = max(1.0, size * uPixels / -view.z);
        // Particles appear in order as the cap comes away.
        float on = smoothstep(seed.x - 0.15, seed.x + 0.05, uAmount * 1.2 - 0.15);
        vAlpha = on * smoothstep(0.0, 0.07, life) * pow(1.0 - life, 1.4) * mix(0.75, 0.055, cloud);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float d = dot(c, c);
        if (d > 1.0) discard;
        gl_FragColor = vec4(mix(vec3(1.0, 0.93, 0.84), uTint, 0.35) * vAlpha * (1.0 - d) * (1.0 - d), 1.0);
        ${ADD_LIGHT}
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  return {
    points,
    update(time, amount, tint, pixels) {
      points.visible = amount > 0.001;
      uniforms.uTime.value = time;
      uniforms.uAmount.value = amount;
      uniforms.uTint.value.copy(tint);
      uniforms.uPixels.value = pixels;
    },
  };
}
