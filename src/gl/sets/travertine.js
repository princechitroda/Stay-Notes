import * as THREE from 'three';
import { lathe } from '../lib/profile.js';
import { extend, NOISE, RELIEF } from '../lib/glsl.js';

/** A honed travertine drum, level top at y = 0. Its bands and pores run through the stone in 3D. */
export function createTravertine({ full, radius, height }) {
  const geometry = lathe([[0, -height], [radius, -height, 0.05], [radius, 0, 0.07], [0, 0]], 128);
  const material = extend(new THREE.MeshStandardMaterial({ roughness: 0.78 }), {
    key: 'travertine',
    defines: { FBM_OCTAVES: full ? 4 : 3 },
    pars: /* glsl */ `
      ${NOISE}
      // Pores open along the softer beds: long and low on the wall, irregular on the cut top.
      float pores(vec3 p) {
        p.xz += 0.09 * (vec2(vnoise(p * 11.0), vnoise(p * 11.0 + 40.0)) - 0.5);
        float beds = smoothstep(0.4, 0.62, vnoise(vec3(p.x * 0.9, p.y * 8.0, p.z * 0.9) + 8.0));
        float hole = 0.68 * vnoise(vec3(p.x * 6.0, p.y * 19.0, p.z * 6.0) + 31.0) + 0.32 * vnoise(vec3(p.x * 17.0, p.y * 40.0, p.z * 17.0));
        float soft = 0.045 + 1.5 * length(fwidth(p));
        return smoothstep(0.64 - soft, 0.64 + soft, hole) * beds;
      }
      float relief(vec3 p) { return 0.12 * vnoise(vec3(p.x * 5.0, p.y * 26.0, p.z * 5.0)) - pores(p); }
      ${RELIEF}
    `,
    after: {
      color_fragment: /* glsl */ `
        vec3 warp = vObj + 0.16 * vec3(0.0, vnoise(vObj * 1.3) - 0.5, 0.0);
        float strata = fbm(vec3(warp.x * 0.7, warp.y * 6.0, warp.z * 0.7));
        float grain = fbm(vec3(warp.x * 5.0, warp.y * 24.0, warp.z * 5.0));
        vec3 stone = mix(vec3(0.60, 0.49, 0.36), vec3(0.89, 0.83, 0.74), smoothstep(0.22, 0.62, strata));
        stone *= 0.9 + 0.2 * grain;
        diffuseColor.rgb = mix(stone, vec3(0.36, 0.27, 0.18), pores(vObj) * 0.6);
      `,
      normal_fragment_maps: 'normal = reliefNormal(normal, vObj, 0.017);',
    },
  });
  const drum = new THREE.Mesh(geometry, material);
  drum.castShadow = drum.receiveShadow = true;
  return drum;
}
