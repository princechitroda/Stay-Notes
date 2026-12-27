import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { extend } from '../lib/glsl.js';
import { keepClear } from './clear.js';
import { petalGeometry, petalSkin } from './petals.js';

const { lerp, smoothstep } = THREE.MathUtils;

/** Move every vertex with `shape(v)` and colour it with the hex, or [r, g, b], that `paint(v)` returns. */
function sculpt(geometry, shape, paint) {
  const at = geometry.attributes.position;
  const colors = new Float32Array(at.count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    c.set(paint(v)).toArray(colors, i * 3);
    shape?.(v);
    at.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
const mix = (a, b) => (t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

function stem(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return sculpt(new THREE.TubeGeometry(curve, 10, radius, 6), null, () => '#5b4a24');
}

function leaf(length = 1, width = 0.44) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 14);
  return sculpt(g, (v) => {
    const t = v.y + 0.5;
    const half = width * Math.sin(Math.PI * t ** 0.8) ** 0.9 * (1 - 0.25 * t);
    const x = v.x * 2;
    v.set(x * half, (t - 0.5) * length, Math.abs(x) * half * 0.55 - 0.34 * (t - 0.4) ** 2 * length);
  }, (v) => mix('#8f8f8f', '#ffffff')(0.35 + 0.65 * smoothstep(Math.abs(v.x), 0.0, 0.09)));
}

const berry = (x, y, r) => sculpt(new THREE.SphereGeometry(r, 26, 18), (v) => {
  v.y -= 0.3 * r * Math.exp(-(v.x * v.x + v.z * v.z) / (0.12 * r * r)) * (v.y > 0 ? 1 : 0);
  v.x += x;
  v.y += y;
}, (v) => mix('#7d0418', '#c31229')(smoothstep(v.y, -r, r)));

const glossy = (options) => new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.12, roughness: 0.38, ...options });
/** Clear in the middle and bright at the rim, without the cost of real refraction. */
const film = (key, opacity, body) => () => extend(
  new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03 }),
  {
    key,
    after: {
      emissivemap_fragment: /* glsl */ `
        float rimward = pow(1.0 - saturate(abs(dot(normalize(vViewPosition), normal))), 2.2);
        totalEmissiveRadiance += diffuseColor.rgb * (${body} + 0.7 * rimward);
        diffuseColor.a = mix(${opacity}, 0.95, rimward);
      `,
    },
  },
);

// Each kind: its shapes, its material, and how large one is. `hangs` keeps a kind roughly upright.
const KINDS = {
  petal: {
    size: 0.62,
    shapes: () => [petalGeometry({ cup: 0.34, curl: 0.42, twist: 0.1, notch: 0.1 }), petalGeometry({ cup: 0.5, curl: 0.2, twist: -0.25, notch: 0.05 })],
    material: petalSkin,
  },
  leaf: {
    size: 0.62,
    shapes: () => [leaf(), leaf(0.9, 0.36)],
    material: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, clearcoat: 0.3 }),
  },
  bean: {
    size: 0.62,
    shapes: () => [sculpt(new THREE.SphereGeometry(0.5, 40, 28), (v) => {
      const groove = Math.exp(-((v.x - 0.05 * Math.sin(v.y * 7)) ** 2) / 0.0014) * (v.z > 0 ? 1 : 0);
      v.set(v.x * 0.74, v.y * 1.02, v.z > 0 ? v.z * 0.36 - groove * 0.09 : v.z * 0.62);
    }, (v) => mix('#ffffff', '#3a2a20')(v.z > 0 ? Math.exp(-((v.x - 0.05 * Math.sin(v.y * 7)) ** 2) / 0.0022) : 0))],
    material: () => glossy({ roughness: 0.45, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
  },
  shard: {
    size: 0.62,
    shapes: () => [[0.2, 0.62, 0.16], [0.26, 0.46, 0.2]].map(([x, y, z]) => mergeGeometries([
      new THREE.OctahedronGeometry(1).scale(x, y, z),
      new THREE.OctahedronGeometry(1).scale(x * 0.6, y * 0.55, z * 0.7).rotateZ(0.8).translate(x * 0.9, -y * 0.25, 0),
    ])),
    material: () => { const m = film('ice', '0.42', '0.16')(); m.flatShading = true; return m; },
  },
  drop: {
    size: 0.4,
    hangs: true,
    shapes: () => [sculpt(new THREE.SphereGeometry(0.5, 32, 24), (v) => {
      if (v.y > 0) { const t = v.y * 2; v.x *= 1 - 0.55 * t * t; v.z *= 1 - 0.55 * t * t; v.y *= 1.5; }
    }, () => '#ffffff')],
    material: film('syrup', '0.72', '0.2'),
  },
  shell: {
    size: 0.6,
    hangs: true,
    // A scallop: ribs fanning out from the hinge, domed, with a rippled lip.
    shapes: () => [sculpt(new THREE.PlaneGeometry(1, 1, 66, 14), (v) => {
      const a = v.x * 2.5;
      const t = v.y + 0.5;
      const rib = Math.cos(v.x * Math.PI * 22);
      const r = t * (1 + 0.035 * rib) * (1 - 0.1 * Math.abs(v.x * 2) ** 3);
      v.set(Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.86 - 0.42, 0.3 * Math.sin(Math.PI * t ** 0.75 * 0.92) + 0.03 * rib * t);
    }, (v) => mix('#c98d74', '#ffffff')(Math.min(1, 0.35 + 0.5 * (v.y + 0.5) + 0.22 * Math.cos(v.x * Math.PI * 22))))],
    material: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
  },
  bubble: { size: 0.34, shapes: () => [new THREE.SphereGeometry(0.5, 32, 24)], material: film('bubble', '0.05', '0.03') },
  flake: {
    size: 0.44,
    shapes: () => [1, 2].map((seed) => sculpt(new THREE.CircleGeometry(0.5, 11, 0).toNonIndexed(), (v) => {
      const a = Math.atan2(v.y, v.x);
      const ragged = 0.72 + 0.28 * Math.sin(a * 3 + seed) * Math.sin(a * 5 + seed * 2.1);
      v.set(v.x * ragged, v.y * ragged * 1.25, 0.5 * v.x * v.x - 0.35 * v.x * v.y * seed);
    }, () => '#ffffff')),
    material: () => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, metalness: 1, roughness: 0.3, flatShading: true, emissive: '#6b4409' }),
  },
  apple: {
    size: 0.9,
    hangs: true,
    shapes: () => {
      // From the puckered base, out to broad shoulders, and down into the hollow at the stalk.
      const outline = new THREE.SplineCurve([
        [0, -0.36], [0.07, -0.42], [0.18, -0.45], [0.32, -0.33], [0.43, -0.1], [0.485, 0.13], [0.45, 0.33], [0.32, 0.43], [0.17, 0.4], [0.07, 0.29], [0, 0.24],
      ].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40);
      outline.forEach((p) => (p.x = Math.max(p.x, 0)));
      const fruit = sculpt(new THREE.LatheGeometry(outline, 44), (v) => {
        const a = Math.atan2(v.z, v.x);
        const lobe = 1 + 0.03 * Math.cos(a * 5) * (v.y < 0 ? 1 : 0.4);
        v.x *= lobe;
        v.z *= lobe;
      }, (v) => {
        const a = Math.atan2(v.z, v.x);
        const streak = 0.5 + 0.5 * Math.sin(a * 21 + 3 * Math.sin(a * 3));
        const hollow = Math.exp(-(v.x * v.x + v.z * v.z) / 0.035) * (v.y > 0 ? 1 : 0.5);
        return mix('#c80a20', '#d8a93a')(Math.min(1, 0.05 * streak * (0.5 + v.y) + 0.8 * hollow));
      });
      const stalk = stem([[0, 0.24, 0], [0.015, 0.42, 0], [0.07, 0.58, 0.01]], 0.018);
      const tuft = leaf(0.34, 0.09);
      tuft.rotateZ(-1.1).translate(0.19, 0.5, 0);
      const green = tuft.attributes.color;
      for (let i = 0; i < green.count; i++) green.setXYZ(i, green.getX(i) * 0.12, green.getY(i) * 0.3, green.getZ(i) * 0.05);
      return [mergeGeometries([fruit, stalk, tuft])];
    },
    material: () => glossy({ side: THREE.DoubleSide, roughness: 0.42, emissive: '#2a0206' }),
  },
  cherry: {
    size: 0.92,
    hangs: true,
    shapes: () => [mergeGeometries([
      berry(-0.24, -0.26, 0.25), berry(0.25, -0.34, 0.23),
      stem([[-0.24, -0.1, 0], [-0.17, 0.26, 0.02], [0.04, 0.56, 0]], 0.014),
      stem([[0.25, -0.2, 0], [0.2, 0.2, 0.03], [0.04, 0.56, 0]], 0.014),
    ])],
    material: () => glossy({ roughness: 0.2 }),
  },
};

// Round the bottles in world units: [x, y, z]. The middle is left to the labels.
const PLACES = [
  [-3.5, 4.75, -1.6], [2.9, 4.8, -2.2], [-2.75, 0.75, 1.3], [3.2, 0.95, 1.1], [4.9, 4.1, -1.2], [-5.0, 3.9, -2.4],
  [-1.95, 3.7, -1.8], [2.35, 3.5, -1.4], [-4.7, 0.9, -1.4], [5.0, 0.7, -1.9], [-2.6, 5.3, -3], [3.9, 5.5, -3],
];
// On a tall screen the bottles nearly fill the width: everything hangs behind them, at the edges and above.
const TALL = [
  [-2.35, 4.5, -1.6], [2.3, 4.7, -2.2], [-0.95, 6.1, -2], [1.45, 6.0, -1.8], [2.5, 3.0, -1.6], [-2.6, 2.7, -2],
  [-2.0, 5.7, -2.6], [2.5, 1.0, -1.8], [-2.6, 0.9, -1.5], [0.4, 5.75, -3], [2.7, 5.6, -3], [-2.8, 3.7, -3],
];
const SPARKS = 46;

/** What floats round the bottles: one kind at a time, made the first time a perfume asks for it. */
export function createDrift({ full, compile }) {
  const group = new THREE.Group();
  const made = {};
  let shown = null; // { kind, tints } on set now
  let wanted = null;
  let grown = 0;

  function build(kind) {
    if (kind === 'spark') {
      const material = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      return { meshes: [new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 1), material, full ? SPARKS : SPARKS / 2)], size: 0.075 };
    }
    const { shapes, material, size, hangs } = KINDS[kind];
    const surface = material();
    const geometries = shapes();
    const count = Math.ceil((full ? PLACES.length : 8) / geometries.length);
    return { meshes: geometries.map((g) => new THREE.InstancedMesh(g, surface, count)), size, hangs };
  }

  async function make(kind) {
    if (made[kind]) return;
    const pieces = (made[kind] = { ...build(kind), group: new THREE.Group(), ready: false });
    for (const m of pieces.meshes) {
      m.frustumCulled = false;
      m.setColorAt(0, new THREE.Color('#fff')); // so that the shader is built with tints
      pieces.group.add(m);
    }
    await compile(pieces.group);
    pieces.group.visible = false;
    group.add(pieces.group);
    pieces.ready = true;
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const screen = new THREE.Vector3();
  const tint = new THREE.Color();

  function dress({ kind, tints }) {
    made[kind].meshes.forEach((m, s) => {
      for (let i = 0; i < m.count; i++) m.setColorAt(i, tint.set(tints[(i * 2 + s + (i >> 1)) % tints.length]));
      m.instanceColor.needsUpdate = true;
    });
  }

  function sparks({ meshes: [mesh], size }, { time, presence, portrait }) {
    for (let i = 0; i < mesh.count; i++) {
      const a = (i * 0.618034) % 1;
      const b = (i * 0.754877) % 1;
      const c = (i * 0.569840) % 1;
      const life = (time * (0.02 + 0.03 * c) + b) % 1; // each climbs from the floor and dies away
      position.set(
        (a - 0.5) * 13 * (portrait ? 0.45 : 1) + Math.sin(time * (0.3 + 0.3 * b) + i) * 0.35,
        life * 6.4,
        lerp(-3.4, 0.2, c),
      );
      const glow = Math.sin(Math.PI * life) * (0.6 + 0.4 * Math.sin(time * 1.1 + i * 2.4));
      mesh.setMatrixAt(i, matrix.compose(position, quaternion.identity(), scale.setScalar(size * (0.35 + 0.9 * b) * glow * presence * grown)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    /** `theme` may have no pieces. Whatever was there shrinks away before the new ones grow. */
    set(theme) {
      wanted = theme.pieces ? { kind: theme.pieces, tints: theme.tints } : null;
    },
    make,
    /**
     * `presence` 0..1 brings them on set. `clear` lists rectangles, in pixels, that they must not cover.
     * `beside` keeps them to the bottle's side of the page, next to the list.
     */
    update({ time, dt, presence, camera, width, height, portrait, clear, beside }) {
      group.visible = presence > 0.001;
      if (!group.visible) return;
      if (wanted) make(wanted.kind);
      const same = shown && wanted && shown.kind === wanted.kind && shown.tints === wanted.tints;
      const settled = shown === wanted || same;
      grown = Math.min(1, Math.max(0, grown + (settled ? dt * 1.3 : -dt * 3.2)));
      if (!settled && grown === 0 && (!wanted || made[wanted.kind].ready)) {
        if (shown) made[shown.kind].group.visible = false;
        shown = wanted;
        if (shown) {
          dress(shown);
          made[shown.kind].group.visible = true;
        }
      }
      if (!shown) return;
      const pieces = made[shown.kind];
      if (shown.kind === 'spark') return sparks(pieces, { time, presence, portrait });

      const unitAt = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      const { meshes, size, hangs } = pieces;
      const total = meshes.length * meshes[0].count;
      for (let i = 0; i < total; i++) {
        const [x, y, z] = (portrait ? TALL : PLACES)[i % PLACES.length];
        const phase = i * 2.399;
        const big = size * (0.78 + ((i * 37) % 10) * 0.05) * (portrait ? 0.86 : 1);
        position.set(
          x * (beside ? 0.82 : 1) + Math.sin(time * 0.21 + phase) * 0.14,
          y + Math.sin(time * 0.29 + phase * 1.7) * 0.16 - (1 - presence) * 3,
          z,
        );
        // Text and buttons are absolute: a piece slides round them.
        const unit = unitAt / (camera.position.z - z);
        screen.copy(position).project(camera);
        const sx = (screen.x * 0.5 + 0.5) * width;
        const sy = (0.5 - screen.y * 0.5) * height;
        let fx = sx;
        let fy = sy;
        for (const box of clear) [fx, fy] = keepClear(fx, fy, box, big * 0.55 * unit + 10);
        position.x += (fx - sx) / unit;
        position.y -= (fy - sy) / unit;

        if (hangs) euler.set(0.32 + 0.2 * Math.sin(time * 0.4 + phase), phase + time * 0.12, 0.34 * Math.sin(time * 0.31 + phase * 1.3));
        else euler.set(phase + time * (0.1 + (i % 3) * 0.05), phase * 1.9 + time * (0.13 - (i % 4) * 0.06), phase * 0.7 + time * 0.06 * (i % 2 ? 1 : -1));
        const up = beside && !portrait && x > 3.5 ? 0 : smoothstep(grown * 1.6 - (i / total) * 0.6, 0, 1);
        const mesh = meshes[i % meshes.length];
        mesh.setMatrixAt(Math.floor(i / meshes.length), matrix.compose(position, quaternion.setFromEuler(euler), scale.setScalar(big * up * presence)));
      }
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    },
  };
}
