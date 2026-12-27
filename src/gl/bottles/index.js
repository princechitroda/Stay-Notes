import * as THREE from 'three';
import { lathe } from '../lib/profile.js';
import { loadPrintFonts, paperGrain } from '../lib/print.js';
import { crystal, ghostGlass, obsidian, paper, perfume, steel } from './materials.js';
import { REFLECTED } from '../floor.js';
import { createLabel20, createLabel100 } from './labels.js';
import { findScent } from '../../data/catalog.js';

const mesh = (parent, geometry, material, { y = 0, shadow = true } = {}) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.y = y;
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  m.layers.enable(REFLECTED);
  parent.add(m);
  return m;
};

/** Glass, plus a plain see-through copy that only the floor's reflection sees: real refraction there is wasted. */
function blow(parent, geometry, glass, ghost) {
  mesh(parent, geometry, glass, { shadow: false }).layers.set(0);
  mesh(parent, geometry, ghost, { shadow: false }).layers.set(REFLECTED);
}

/** 100 ml: heavy foot, round shoulders, flared glass lip, and a sphere cap. */
function createSignature({ label, grain, shared, metals, full }) {
  const group = new THREE.Group();
  const glass = crystal({ foot: 0.34, shoulder: 3, thickness: 0.35 });
  blow(group, lathe([
    [0, 0], [1, 0, 0.1], [1, 3.16, 0.36], [0.46, 3.38, 0.12], [0.44, 3.6, 0.08],
    [0.71, 3.68, 0.05], [0.71, 3.83, 0.06], [0.37, 3.85, 0.02], [0.35, 3.62],
  ], full ? 128 : 72), glass, metals.ghost);
  mesh(group, lathe([[0, 0.34], [0.89, 0.34, 0.12], [0.89, 2.98, 0.025], [0, 2.98]]), perfume({ radius: 0.89, tube: 0.05, shared }));
  mesh(group, new THREE.CylinderGeometry(0.032, 0.032, 0.76, 16), metals.steel, { y: 3.34 });
  mesh(group, new THREE.CylinderGeometry(1.006, 1.006, 2.3, 96, 1, true, -1.22, 2.44), paper({ map: label.map, finish: label.finishMap, grain, name: label.uniforms }), { y: 1.62 });

  // The cap, cut flat where it sits on the lip.
  const cap = Array.from({ length: 49 }, (_, i) => {
    const a = -0.97 + (i / 48) * (Math.PI / 2 + 0.97);
    return [Math.max(0, Math.cos(a)) * 0.66, Math.sin(a) * 0.66];
  });
  mesh(group, lathe(cap, full ? 96 : 64), metals.black, { y: 4.4 });
  return { group };
}

/** 20 ml: the slim round travel bottle, in the proportions of the real one. */
function createTravel({ label, grain, shared, metals, full }) {
  const group = new THREE.Group();
  const glass = crystal({ foot: 0.18, shoulder: 2.36, thickness: 0.2 });
  blow(group, lathe([
    [0, 0], [0.5, 0, 0.06], [0.5, 2.52, 0.15], [0.31, 2.54, 0.03], [0.3, 2.62],
  ], full ? 96 : 64), glass, metals.ghost);
  mesh(group, lathe([[0, 0.17], [0.44, 0.17, 0.08], [0.44, 2.38, 0.015], [0, 2.38]]), perfume({ radius: 0.44, tube: 0.05, shared }));
  mesh(group, new THREE.CylinderGeometry(0.2, 0.2, 0.2, 48), metals.steel, { y: 2.5 });
  mesh(group, lathe([[0, 2.58], [0.37, 2.58, 0.015], [0.37, 3.72, 0.035], [0, 3.725]], 72), metals.black);
  mesh(group, new THREE.CylinderGeometry(0.505, 0.505, 1.97, 96, 1, true, -Math.PI, Math.PI * 2), paper({ map: label.map, finish: label.finishMap, grain, name: label.uniforms }), { y: 1.285 });
  return { group };
}

/** Beer-Lambert: turn the colour seen through one bottle's width into an absorption rate. */
function absorption(scent, target = new THREE.Vector3()) {
  const tint = new THREE.Color(scent.liquid);
  return target.set(-Math.log(tint.r), -Math.log(tint.g), -Math.log(tint.b)).multiplyScalar(1.6);
}

export function createBottles({ full }) {
  const grain = paperGrain();
  const metals = { steel: steel(), black: obsidian(), ghost: ghostGlass() };
  const surroundings = { uBackdrop: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() } };
  const make = (build, label) => {
    const uAbsorb = { value: new THREE.Vector3() };
    const bottle = build({ label, grain, metals, full, shared: { ...surroundings, uAbsorb } });
    const wanted = new THREE.Vector3();
    return {
      ...bottle,
      label,
      wear(scent) {
        label.setName(scent.name);
        absorption(scent, wanted);
      },
      step(dt) {
        label.step(dt);
        uAbsorb.value.lerp(wanted, 1 - Math.exp(-7 * dt));
      },
    };
  };
  const signature = make(createSignature, createLabel100());
  const travel = make(createTravel, createLabel20());
  const all = [signature, travel];

  const print = () => all.forEach((b) => b.label.print());
  print();
  return {
    signature,
    travel,
    grain,
    ready: loadPrintFonts().then(print),
    /** Names and liquids move to the new scent over the next half second. */
    setScent(scent) {
      signature.wear(scent);
      travel.wear(scent);
    },
    step: (dt) => all.forEach((b) => b.step(dt)),
    /** What the liquid sees behind it. */
    light(backdrop, glowColor, glow) {
      surroundings.uBackdrop.value.copy(backdrop);
      surroundings.uGlow.value.copy(glowColor).multiplyScalar(glow);
    },
  };
}
