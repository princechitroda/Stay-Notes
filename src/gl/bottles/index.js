import * as THREE from 'three';
import { lathe } from '../lib/profile.js';
import { loadPrintFonts, paperGrain } from '../lib/print.js';
import { brushedGold, crystal, ghostGlass, obsidian, paper, perfume, steel } from './materials.js';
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

/** 100 ml: heavy foot, round shoulders, flared glass lip, gold atomiser and a sphere cap that lifts off. */
function createSignature({ label, grain, shared, metals, full }) {
  const group = new THREE.Group();
  const glass = crystal({ foot: 0.34, shoulder: 3, thickness: 0.35 });
  blow(group, lathe([
    [0, 0], [1, 0, 0.1], [1, 3.16, 0.36], [0.46, 3.38, 0.12], [0.44, 3.6, 0.08],
    [0.71, 3.68, 0.05], [0.71, 3.83, 0.06], [0.37, 3.85, 0.02], [0.35, 3.62],
  ], full ? 128 : 72), glass, metals.ghost);
  mesh(group, lathe([[0, 0.34], [0.89, 0.34, 0.12], [0.89, 2.98, 0.025], [0, 2.98]]), perfume({ radius: 0.89, tube: 0.05, shared }));
  mesh(group, new THREE.CylinderGeometry(0.032, 0.032, 0.76, 16), metals.steel, { y: 3.34 });
  // Foil collar and actuator, hidden inside the cap until it lifts.
  const collar = mesh(group, lathe([
    [0, 3.62], [0.345, 3.62, 0.02], [0.345, 3.88, 0.03], [0.26, 3.9, 0.02], [0.25, 4.04, 0.03],
    [0.19, 4.06, 0.02], [0.19, 4.36, 0.05], [0, 4.37],
  ], 72), metals.gold);
  const nozzle = mesh(group, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 24), metals.black, { y: 4.22 });
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.z = 0.185;
  mesh(group, new THREE.CylinderGeometry(1.006, 1.006, 2.3, 96, 1, true, -1.22, 2.44), paper({ map: label.map, finish: label.finishMap, grain, name: label.uniforms }), { y: 1.62 });

  // The cap is a sphere with a socket cut in its base, so the open underside reads correctly.
  const cap = new THREE.Group();
  const arc = Array.from({ length: 49 }, (_, i) => {
    const a = -0.97 + (i / 48) * (Math.PI / 2 + 0.97);
    return new THREE.Vector2(Math.max(0, Math.cos(a)) * 0.66, Math.sin(a) * 0.66);
  });
  const socket = [[0, 0.05], [0.3, 0.05], [0.3, -0.53]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(cap, new THREE.LatheGeometry([...socket, ...arc], full ? 96 : 64), metals.black);
  const seat = 4.4;
  cap.position.y = seat;
  group.add(cap);

  const works = [collar, nozzle];
  return {
    group,
    works,
    /** 0 is capped; 1 is lifted clear and leaning, held in the air beside the atomiser. */
    uncap(t) {
      for (const part of works) part.visible = t > 0.001;
      const lift = THREE.MathUtils.smootherstep(t, 0.05, 0.75);
      const lean = THREE.MathUtils.smootherstep(t, 0.4, 1);
      cap.position.set(lean * 0.42, seat + lift * 1.12, 0);
      cap.rotation.set(0, THREE.MathUtils.smootherstep(t, 0, 0.4) * 0.9, -lean * 0.38);
    },
  };
}

/** 20 ml: the slim round travel bottle with its tall cap and full-wrap label. */
function createTravel({ label, grain, shared, metals, full }) {
  const group = new THREE.Group();
  const glass = crystal({ foot: 0.28, shoulder: 2.5, thickness: 0.2 });
  blow(group, lathe([
    [0, 0], [0.5, 0, 0.07], [0.5, 2.68, 0.17], [0.31, 2.7, 0.03], [0.3, 2.78],
  ], full ? 96 : 64), glass, metals.ghost);
  mesh(group, lathe([[0, 0.27], [0.44, 0.27, 0.08], [0.44, 2.53, 0.015], [0, 2.53]]), perfume({ radius: 0.44, tube: 0.05, shared }));
  mesh(group, new THREE.CylinderGeometry(0.2, 0.2, 0.2, 48), metals.steel, { y: 2.66 });
  mesh(group, lathe([[0, 2.74], [0.385, 2.74, 0.015], [0.385, 3.94, 0.05], [0, 3.945]], 72), metals.black);
  mesh(group, new THREE.CylinderGeometry(0.505, 0.505, 2.06, 96, 1, true, -Math.PI, Math.PI * 2), paper({ map: label.map, finish: label.finishMap, grain, name: label.uniforms }), { y: 1.39 });
  return { group };
}

// Scents that join the selected one in the travel-size lineup: the first two that are not already showing.
const COMPANY = ['Aqua Desire', 'Rebel', 'Halo Flora'];

/** Beer-Lambert: turn the colour seen through one bottle's width into an absorption rate. */
function absorption(scent, target = new THREE.Vector3()) {
  const tint = new THREE.Color(scent.liquid);
  return target.set(-Math.log(tint.r), -Math.log(tint.g), -Math.log(tint.b)).multiplyScalar(1.6);
}

export function createBottles({ full }) {
  const grain = paperGrain();
  const metals = { gold: brushedGold(), steel: steel(), black: obsidian(), ghost: ghostGlass() };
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
  const lineup = [];
  const all = [signature, travel];
  let current = null;
  const company = () => lineup.forEach((b, i) => b.wear(findScent(COMPANY.filter((name) => name !== current.name)[i])));

  const print = () => all.forEach((b) => b.label.print());
  print();
  return {
    signature,
    travel,
    lineup,
    grain,
    ready: loadPrintFonts().then(print),
    /** The two extra travel bottles, needed only by the ritual act. */
    addLineup() {
      for (let i = 0; i < 2; i++) {
        const bottle = make(createTravel, createLabel20(0.8));
        bottle.label.print();
        lineup.push(bottle);
        all.push(bottle);
      }
      company();
      return lineup.map((b) => b.group);
    },
    /** Names and liquids move to the new scent over the next half second. */
    setScent(scent) {
      signature.wear(scent);
      travel.wear(scent);
      current = scent;
      company();
    },
    step: (dt) => all.forEach((b) => b.step(dt)),
    /** What the liquid sees behind it. */
    light(backdrop, glowColor, glow) {
      surroundings.uBackdrop.value.set(backdrop);
      surroundings.uGlow.value.copy(glowColor).multiplyScalar(glow);
    },
  };
}
