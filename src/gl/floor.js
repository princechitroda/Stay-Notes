import * as THREE from 'three';
import { createTarget } from './lib/fullscreen.js';

export const REFLECTED = 2; // the layer holding what the floor can see

/** A dark mirror at y = 0. It reflects the backdrop and a cheap second view of the bottles. */
export function createFloor({ full, scenery }) {
  const target = createTarget({ depthBuffer: true });
  const eye = new THREE.PerspectiveCamera();
  eye.layers.set(REFLECTED);
  const uniforms = {
    uScenery: { value: scenery.texture },
    uBottles: { value: target.texture },
    uHorizon: { value: 0 },
    uAmount: { value: 0 },
    uGloss: { value: 0 },
    uFeet: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, // x, z, radius, presence
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: { TAPS: full ? 9 : 8, SPREAD: full ? '1.0' : '0.6' },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec4 vClip;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vClip = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        gl_Position = vClip;
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      uniform sampler2D uScenery, uBottles;
      uniform float uHorizon, uAmount, uGloss;
      uniform vec4 uFeet[4];
      varying vec3 vWorld; varying vec4 vClip;
      void main() {
        vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;
        vec3 far = texture2D(uScenery, uv).rgb;

        // Reflections soften with distance from the feet of the bottles.
        float reach = saturate((0.55 - vWorld.z) * -0.22);
        float spin = rand(gl_FragCoord.xy) * PI2;
        vec3 sky = vec3(0.0); vec4 glass = vec4(0.0);
        for (int i = 0; i < TAPS; i++) {
          float k = (float(i) + 0.5) / float(TAPS);
          vec2 o = sqrt(k) * vec2(cos(spin + float(i) * 2.4), sin(spin + float(i) * 2.4));
          sky += texture2D(uScenery, vec2(uv.x, 2.0 * uHorizon - uv.y) + o * vec2(0.012, 0.03)).rgb;
          glass += texture2D(uBottles, vec2(uv.x, 1.0 - uv.y) + o * (0.0012 + 0.013 * reach) * SPREAD * vec2(0.7, 1.4));
        }
        sky /= float(TAPS); glass /= float(TAPS);

        vec3 toEye = normalize(cameraPosition - vWorld);
        float sheen = mix(0.16, 1.0, pow(1.0 - toEye.y, 5.0)) * uGloss;
        // The near floor falls into shade, which also keeps copy laid over it readable.
        sheen *= mix(1.0, 0.22, smoothstep(0.9, 5.0, vWorld.z));
        vec3 col = mix(sky, glass.rgb / max(glass.a, 1e-3), glass.a) * sheen + 0.006 * vec3(1.0, 0.7, 0.5);
        for (int i = 0; i < 4; i++) {
          float d = length(vWorld.xz - uFeet[i].xy) / uFeet[i].z;
          col *= 1.0 - uFeet[i].w * 0.7 * exp(-pow(max(d - 0.85, 0.0) * 3.2, 1.3));
        }
        float reachBack = smoothstep(-6.0, -3.4, vWorld.z);
        gl_FragColor = vec4(mix(far, col, uAmount * reachBack), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 6;

  return {
    mesh,
    target,
    resize(width, height) {
      const scale = full ? 0.5 : 0.4;
      target.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    },
    /** `aim` is the point the camera looks at. */
    render(renderer, scene, camera, aim, state, feet, refresh) {
      mesh.visible = state.floor > 0.001;
      if (!mesh.visible) return;
      uniforms.uAmount.value = state.floor;
      uniforms.uGloss.value = state.gloss;
      uniforms.uHorizon.value = scenery.horizon;
      feet.forEach((f, i) => uniforms.uFeet.value[i].set(f.x, f.z, f.radius, f.presence));

      if (!refresh) return;
      // The camera seen in the mirror. Its picture comes out upside down, hence 1 - uv.y above.
      eye.position.copy(camera.position).setY(-camera.position.y);
      eye.lookAt(aim.x, -aim.y, aim.z);
      eye.projectionMatrix.copy(camera.projectionMatrix);
      eye.projectionMatrix.elements[9] *= -1;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

      const { background } = scene;
      scene.background = null;
      renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
      renderer.shadowMap.autoUpdate = true;
      scene.background = background;
    },
    dispose: () => target.dispose(),
  };
}
