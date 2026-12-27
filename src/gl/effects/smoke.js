import * as THREE from 'three';
import { NOISE } from '../lib/glsl.js';

/**
 * Incense rising from the stone. Each strand follows a helix round the bottle: the part passing in front is
 * drawn on a near sheet and the part behind on a far one, so the smoke truly wraps the glass.
 */
export function createSmoke({ full }) {
  const uniforms = { uTime: { value: 0 }, uAmount: { value: 0 }, uShade: { value: new THREE.Color() }, uLight: { value: new THREE.Color() } };
  const geometry = new THREE.PlaneGeometry(7, 8.5);
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const material = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uSide: { value: side } },
      defines: { FBM_OCTAVES: 1, STRANDS: 2 },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vPos; void main() { vPos = position.xy + vec2(0.0, 4.25); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        #include <common>
        varying vec2 vPos;
        uniform float uTime, uAmount, uSide;
        uniform vec3 uShade, uLight;
        ${NOISE}
        void main() {
          float y = vPos.y, sum = 0.0;
          float loose = smoothstep(0.3, 6.5, y);
          for (int i = 0; i < STRANDS; i++) {
            float k = float(i);
            float angle = y * (0.72 + 0.09 * k) + k * 2.4 - uTime * (0.10 + 0.015 * k);
            float front = smoothstep(-0.25, 0.35, cos(angle) * uSide);
            if (front <= 0.0) continue;
            float drift = vnoise(vec3(y * 0.75 - uTime * 0.28, k * 7.0, uTime * 0.05)) - 0.5;
            float x = (1.42 + 0.5 * loose) * sin(angle) + drift * 1.5 * loose;
            float width = mix(0.16, 1.15, loose);
            float s = (vPos.x - x) / width;
            if (abs(s) > 2.2) continue;
            // Noise laid along the flow, keeping only its creases: they read as long, folding threads.
            vec3 q = vec3(s * 0.8 + k * 9.0, y * 0.30 - uTime * 0.13, uTime * 0.04 + k);
            q.x += 1.1 * (vnoise(vec3(s * 0.5 + k, y * 0.62 - uTime * 0.2, 4.0)) - 0.5);
            float n = 0.7 * vnoise(q * 2.1) + 0.3 * vnoise(q * 4.4 + 9.0);
            float thread = 0.3 + 0.7 * pow(1.0 - abs(2.0 * n - 1.0), 3.0);
            sum += exp(-s * s * 1.3) * thread * front * mix(1.0, 0.55, loose);
          }
          float fade = smoothstep(-0.2, 0.7, y) * (1.0 - smoothstep(4.6, 7.6, y));
          // Thin out over the label and cap, so the one stays legible and the other stays black.
          fade *= 1.0 - 0.72 * step(0.0, uSide) * smoothstep(1.25, 0.8, abs(vPos.x)) * smoothstep(0.2, 0.7, y) * smoothstep(3.3, 2.7, y);
          fade *= 1.0 - 0.6 * step(0.0, uSide) * smoothstep(0.85, 0.5, abs(vPos.x)) * smoothstep(3.3, 3.8, y) * smoothstep(5.5, 5.0, y);
          // Brightest where the lamp from the top left catches it.
          vec3 tone = mix(uShade, uLight, saturate(0.5 - vPos.x * 0.22));
          tone = mix(vec3(dot(tone, vec3(0.3333))), tone, 0.4); // smoke is grey: it only borrows a little colour
          gl_FragColor = vec4(tone * sum * fade * uAmount * 0.26, 1.0);
        }`,
    });
    const sheet = new THREE.Mesh(geometry, material);
    sheet.position.set(0, 4.0, 0.55 + side * 1.25);
    sheet.renderOrder = side;
    group.add(sheet);
  }
  return {
    group,
    /** `light` is where the lamp catches the smoke and `shade` the far side. */
    tint(light, shade) {
      uniforms.uLight.value.copy(light);
      uniforms.uShade.value.copy(shade);
    },
    update(time, amount) {
      group.visible = amount > 0.001;
      uniforms.uTime.value = time;
      uniforms.uAmount.value = amount;
    },
  };
}
