import * as THREE from 'three';
import { extend } from '../lib/glsl.js';
import { keepClear } from './clear.js';

const SHAPES = [
  { cup: 0.34, curl: 0.42, twist: 0.1, notch: 0.1 },
  { cup: 0.5, curl: 0.2, twist: -0.25, notch: 0.05 },
  { cup: 0.24, curl: 0.62, twist: 0.3, notch: 0.14 },
  { cup: 0.42, curl: -0.18, twist: -0.12, notch: 0.07 },
];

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

// Scattered round the bottle in world units, nearest last. The title's side is kept clear below.
const PLACES = [
  [-3.6, 4.6, -3.2], [-1.2, 5.6, -2.6], [2.5, 5.1, -3], [4.4, 3.4, -2.4],
  [3.2, 0.1, -2.2], [-3.9, 1.5, -1.8], [-2.5, 3.2, -0.8], [2.1, 3.9, -0.6],
  [1.9, 1.1, 0.4], [-2.2, 0.5, 0.8], [0.6, -0.5, 1.6], [-1.7, 4.4, 1.5],
  [2.6, 2.4, 1.9], [-3.1, 2.3, 2.6], [1.1, 5.2, 2.4], [-1.1, 0.0, 3.4],
];
const TINTS = ['#EDB4B5', '#F3C9C6', '#E3A0A5', '#F6D6D1'];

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

export function createPetals() {
  const material = petalSkin();
  const group = new THREE.Group();
  const perShape = PLACES.length / SHAPES.length;
  const meshes = SHAPES.map((shape) => {
    const mesh = new THREE.InstancedMesh(petalGeometry(shape), material, perShape);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  });
  const petals = PLACES.map((place, i) => {
    const mesh = meshes[i % SHAPES.length];
    const index = Math.floor(i / SHAPES.length);
    mesh.setColorAt(index, new THREE.Color(TINTS[(i * 3 + index) % TINTS.length]));
    return {
      mesh, index,
      home: new THREE.Vector3(...place),
      size: 0.62 + ((i * 37) % 10) * 0.045,
      spin: new THREE.Vector3(0.11 + (i % 3) * 0.05, 0.16 - (i % 4) * 0.07, 0.08 * (i % 2 ? 1 : -1)),
      phase: i * 2.399,
      push: new THREE.Vector2(),
    };
  });

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const screen = new THREE.Vector3();
  const shove = new THREE.Vector2();

  return {
    group,
    count: petals.length,
    /**
     * `presence` 0..1 brings the petals on set, `travel` 0..1 is progress through the act.
     * `clear` is the title's rectangle and `pointer` the cursor, both in pixels; either may be null.
     */
    update({ time, dt, presence, travel, camera, width, height, clear, pointer, portrait }) {
      group.visible = presence > 0.001;
      if (!group.visible) return;
      const ease = 1 - Math.exp(-3 * dt);
      for (const p of petals) {
        const near = (p.home.z + 3.2) / 6.6;
        const spread = portrait ? 0.62 : 1;
        position.set(
          p.home.x * spread + Math.sin(time * 0.23 + p.phase) * 0.16,
          p.home.y + Math.sin(time * 0.31 + p.phase * 1.7) * 0.14 + (travel - 0.5) * (0.7 + near * 2.2) - (1 - presence) * (5 + near * 5),
          p.home.z,
        );
        const unit = height / (2 * Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - p.home.z)); // pixels per world unit
        const radius = p.size * 0.62 * unit;
        screen.copy(position).project(camera);
        const sx = (screen.x * 0.5 + 0.5) * width;
        const sy = (0.5 - screen.y * 0.5) * height;

        // The cursor's push is eased, so petals drift aside.
        shove.set(0, 0);
        if (pointer) {
          const dx = sx - pointer.x;
          const dy = sy - pointer.y;
          const length = Math.hypot(dx, dy) || 1;
          shove.set(dx / length, dy / length).multiplyScalar(70 * Math.exp(-(length * length) / 26000));
        }
        p.push.lerp(shove, ease);
        // The title's box is absolute: it is applied last, and never eased.
        const x = sx + p.push.x;
        const y = sy + p.push.y;
        const [fx, fy] = clear ? keepClear(x, y, clear, radius + 24) : [x, y];
        position.x += (fx - sx) / unit;
        position.y -= (fy - sy) / unit;

        euler.set(p.phase + time * p.spin.x + travel * 1.1, p.phase * 1.9 + time * p.spin.y, p.phase * 0.7 + time * p.spin.z + travel * 0.8);
        matrix.compose(position, quaternion.setFromEuler(euler), scale.setScalar(p.size * (portrait ? 0.8 : 1)));
        p.mesh.setMatrixAt(p.index, matrix);
      }
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    },
  };
}
