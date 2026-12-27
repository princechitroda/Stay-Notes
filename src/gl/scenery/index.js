import * as THREE from 'three';
import { createPass, createTarget } from '../lib/fullscreen.js';
import { createPlates } from './plates.js';
import { plateFragment } from './shader.js';
import { plateFor, STAGE } from '../../data/plates.js';

const FOOT = new THREE.Vector3(0, 0, 0.55); // where the bottles stand
const smooth = (x) => x * x * (3 - 2 * x);

/**
 * The backdrop: a photographed set for each perfume, then one they share for the second scene. It is drawn once a frame
 * into one picture, which the scene and the glass both read.
 */
export function createScenery({ full }) {
  const target = createTarget();
  const plates = createPlates();
  const uniforms = {
    uTime: { value: 0 }, uAspect: { value: 1 }, uWeight: { value: 0 }, uPlate: { value: null }, uWindow: { value: new THREE.Vector4() },
    uFoot: { value: new THREE.Vector2() }, uUnit: { value: 1 }, uMoved: { value: new THREE.Vector2() }, uEye: { value: 1 }, uShade: { value: 0 },
    uPortrait: { value: 0 }, uDawn: { value: 1 }, uTint: { value: new THREE.Color() },
  };
  const pass = createPass({ fragmentShader: plateFragment, uniforms, defines: { FBM_OCTAVES: full ? 4 : 3 }, additive: true });

  let chosen = null; // the perfume's name and theme
  let shape = 'wide';
  const want = ({ name, theme }, hold) => Object.assign(plates.get(name, shape, hold), { shade: theme.shade });
  const stage = () => Object.assign(plates.get(STAGE, shape), { shade: 0.5 });

  /** Fade towards the chosen set once it has arrived. At most two are ever on screen. */
  function blend(renderer, dt) {
    const next = want(chosen, true);
    if (!next.ready) plates.prepare(renderer, next);
    const others = plates.all().filter((p) => p !== next && p.amount > 0).sort((a, b) => b.amount - a.amount);
    if (next.ready) {
      others.slice(1).forEach((p) => (p.amount = 0));
      next.amount = dt ? Math.min(1, next.amount + dt * 1.7) : 1; // no time passes before the first frame
      if (others[0]) others[0].amount = 1 - next.amount;
    }
    if (!next.ready || !others[0]) return [others[0], next].filter((p) => p?.amount > 0).map((plate) => ({ plate, weight: smooth(plate.amount) }));
    return [{ plate: next, weight: smooth(next.amount) }, { plate: others[0], weight: 1 - smooth(next.amount) }];
  }

  const v = new THREE.Vector3();
  const toScreen = (point, camera, out) => {
    v.copy(point).project(camera);
    return out.set((v.x * 0.5 + 0.5) * uniforms.uAspect.value, v.y * 0.5 + 0.5);
  };

  const white = new THREE.Color('#ffffff');
  const tint = new THREE.Color();
  let standing = 0; // the camera's height
  function draw(renderer, plate, weight, colour) {
    uniforms.uPlate.value = plate.texture;
    uniforms.uWindow.value.set(plate.left, plate.low, plate.width, plate.height);
    uniforms.uEye.value = plate.eye;
    uniforms.uMoved.value.y = plate.eye - standing;
    uniforms.uShade.value = plate.shade;
    uniforms.uTint.value.copy(colour);
    uniforms.uWeight.value = weight;
    pass.render(renderer, target);
  }

  return {
    texture: target.texture,
    setScent: (name, theme) => (chosen = { name, theme }),
    /** Fetch a perfume's set ahead of time. */
    prepare: (renderer, name, theme) => Promise.all([pass.compile(renderer, target), plates.prepare(renderer, want({ name, theme }))]),
    /** Fetch the second scene's. */
    finish: (renderer) => plates.prepare(renderer, stage()),
    resize(width, height, detail) {
      shape = plateFor(width, height);
      const scale = detail ? 0.8 : 0.6;
      target.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
      uniforms.uAspect.value = width / height;
    },
    /** `air` is the light of the chosen perfume, which the shared set takes on. */
    render(renderer, camera, { state, time, dt, air, dawn }) {
      uniforms.uTime.value = time;
      const top = toScreen(v.copy(FOOT).setY(1), camera, uniforms.uFoot.value).y;
      uniforms.uUnit.value = top - toScreen(FOOT, camera, uniforms.uFoot.value).y;
      uniforms.uPortrait.value = shape === 'tall' ? 1 : 0;
      uniforms.uDawn.value = dawn;
      uniforms.uMoved.value.x = -camera.position.x;
      standing = camera.position.y;
      // The scenes on show add up to one picture.
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.autoClear = false;
      if (state.isHalo > 0.001) for (const { plate, weight } of blend(renderer, dt)) draw(renderer, plate, state.isHalo * weight, white);
      if (state.isStone > 0.001) {
        const set = stage();
        if (set.ready) draw(renderer, set, state.isStone, tint.copy(air).multiplyScalar(1 / Math.max(air.r, air.g, air.b, 0.01)).lerp(white, 0.45));
        else plates.prepare(renderer, set);
      }
      renderer.autoClear = true;
    },
    dispose() {
      for (const part of [pass, plates, target]) part.dispose();
    },
  };
}
