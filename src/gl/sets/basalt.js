import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { extend, NOISE, RELIEF } from '../lib/glsl.js';

/** A craggy volcanic plinth with a worn, level top at y = 0. */
export function createBasalt({ full }) {
  const noise = new ImprovedNoise();
  const ridged = (x, y, z) => {
    let sum = 0;
    let amp = 0.5;
    for (let o = 0; o < 4; o++) {
      sum += amp * (1 - Math.abs(noise.noise(x, y, z)) * 2);
      x = x * 2.1 + 5.2;
      y = y * 2.1 + 1.3;
      z = z * 2.1 + 9.7;
      amp *= 0.42;
    }
    return sum;
  };

  const geometry = new THREE.SphereGeometry(1, full ? 220 : 120, full ? 140 : 80);
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    // Squaring the sphere gives cliffs rather than a dome.
    const flat = 1 / Math.max(0.75, Math.hypot(v.x, v.z) ** 0.35);
    const crag = ridged(v.x * 1.5 + 3, v.y * 1.9, v.z * 1.5 + 7) - 0.45;
    const slab = noise.noise(v.x * 1.1 + 20, v.y * 3.4, v.z * 1.1) * 0.22;
    const swell = 1 + crag * 0.36 + slab;
    v.set(v.x * 2.35 * swell * flat, v.y * 2.3 * swell - 1.35, v.z * 2 * swell * flat);
    // Below the first ledge the stone runs down out of frame, so tall screens never see its underside.
    if (v.y < -1.3) v.y = -1.3 + (v.y + 1.3) * 3.2;
    const reach = Math.hypot(v.x, v.z);
    const wear = THREE.MathUtils.smoothstep(reach, 1.05, 1.9);
    const top = wear * (ridged(v.x * 1.1, 4, v.z * 1.1) - 0.8) * 0.75;
    v.y = Math.min(v.y, top);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();

  const base = new THREE.MeshPhysicalMaterial({ color: '#15110E', roughness: 0.94, specularIntensity: 0.4 });
  const material = extend(base, {
    key: 'basalt',
    defines: { FBM_OCTAVES: full ? 5 : 3 },
    pars: /* glsl */ `
      ${NOISE}
      float vesicles(vec3 p) { return smoothstep(0.62, 0.8, vnoise(p * 13.0)); }
      float relief(vec3 p) { return 0.6 * vnoise(p * 5.0) + 0.3 * vnoise(p * 12.0) + 0.14 * vnoise(p * 27.0) - 0.3 * vesicles(p); }
      ${RELIEF}
    `,
    after: {
      color_fragment: /* glsl */ `
        float mottle = fbm(vObj * 4.0);
        diffuseColor.rgb *= mix(0.4, 1.8, mottle) * (1.0 - 0.6 * vesicles(vObj));
        diffuseColor.rgb += vec3(0.022, 0.011, 0.004) * smoothstep(0.5, 0.75, fbm(vObj * 1.7 + 4.0));
      `,
      normal_fragment_maps: 'normal = reliefNormal(normal, vObj, 0.13);',
    },
  });
  const rock = new THREE.Mesh(geometry, material);
  rock.castShadow = rock.receiveShadow = true;
  return rock;
}
