import * as THREE from 'three';
import { extend } from '../lib/glsl.js';

/** A rose petal: narrow claw, broad notched lip, cupped across its width and curled back at the edge. */
export function petalGeometry({ cup, curl, twist, notch }) {
  const rings = 12;
  const spokes = 44;
  const positions = [0, 0, 0];
  const index = [];
  for (let r = 1; r <= rings; r++) {
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2;
      const fromLip = Math.atan2(Math.cos(a), Math.sin(a)); // 0 at the middle of the lip
      const out = (r / rings) * (0.5 - notch * 0.6 * Math.exp(-fromLip * fromLip * 7));
      const y = Math.sin(a) * out;
      const x = Math.cos(a) * out * THREE.MathUtils.lerp(0.42, 1.02, THREE.MathUtils.smoothstep(y, -0.52, 0.12));
      const edge = (r / rings) ** 4;
      const lip = Math.max(0, y - 0.08);
      const z = cup * (x * x * 2.1 + y * y * 0.7) - curl * lip * lip * 2.4 + twist * x * y * 1.6 + edge * 0.022 * Math.sin(a * 5 + cup * 20);
      positions.push(x, y, z);
      const here = 1 + (r - 1) * spokes + k;
      const next = 1 + (r - 1) * spokes + ((k + 1) % spokes);
      if (r === 1) index.push(0, here, next);
      else index.push(here - spokes, here, next, here - spokes, next, next - spokes);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Thin enough that light behind a petal glows through it. */
export const petalSkin = () => extend(
    new THREE.MeshPhysicalMaterial({
      side: THREE.DoubleSide, roughness: 0.62, sheen: 1, sheenRoughness: 0.45, sheenColor: '#FFD9D4', specularIntensity: 0.35,
    }),
    {
      key: 'petal',
      after: {
        color_fragment: /* glsl */ `
          float along = vObj.y + 0.5;
          float vein = sin(vObj.x * 70.0 / (0.25 + along)) * 0.5 + 0.5;
          // Deep at the claw, pale and thin at the lip.
          diffuseColor.rgb *= mix(vec3(0.80, 0.50, 0.52), vec3(1.0), smoothstep(0.0, 0.62, along));
          diffuseColor.rgb *= 0.95 + 0.05 * vein;
        `,
        emissivemap_fragment: /* glsl */ `
          // Backlight entering the far face and scattering out of this one, warmest where the petal is thick.
          vec3 lamp = normalize(vec3(0.35, 0.55, -0.75));
          float through = pow(saturate(0.5 - 0.5 * dot(normal, lamp) + 0.15), 1.6);
          float thin = smoothstep(0.1, 0.95, along);
          totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.80, 0.46, 0.44), vec3(0.88, 0.72, 0.68), thin) * through * 0.6;
        `,
      },
    },
  );
