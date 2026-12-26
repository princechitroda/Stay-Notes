import * as THREE from 'three';
import { createPass, createTarget } from '../lib/fullscreen.js';
import { sceneryFragment } from './shader.js';

const ORB = { position: new THREE.Vector3(0.12, 2.55, -4), radius: 2.95 };
const SUBJECT = new THREE.Vector3(0, 2.4, 0.5);

/**
 * The backdrop, painted once a frame at reduced size. The scene, the glass and the floor all read this one
 * picture, so its cost is paid once however many surfaces show it.
 */
export function createScenery({ full }) {
  const target = createTarget();
  const uniforms = {
    uTime: { value: 0 }, uAspect: { value: 1 }, uRows: { value: 1 }, uPortrait: { value: 0 },
    uBase: { value: new THREE.Color() },
    uOrb: { value: new THREE.Vector3() }, uSubject: { value: new THREE.Vector2() }, uPointer: { value: new THREE.Vector2() },
    uAccent: { value: new THREE.Color() }, uDawn: { value: 1 },
  };
  const ACTS = { halo: 'isHalo', stone: 'isStone', flora: 'isFlora', ritual: 'isRitual', collection: 'isCollection' };
  const passes = Object.entries(ACTS).map(([act, weight]) => ({
    act,
    weight,
    ...createPass({
      fragmentShader: sceneryFragment(act),
      uniforms: { ...uniforms, uWeight: { value: 0 } },
      defines: { FBM_OCTAVES: full ? 4 : 3 },
      additive: true,
    }),
  }));
  const v = new THREE.Vector3();
  const rising = new THREE.Vector3();
  const toScreen = (point, camera) => {
    v.copy(point).project(camera);
    return [(v.x * 0.5 + 0.5) * uniforms.uAspect.value, v.y * 0.5 + 0.5];
  };

  return {
    texture: target.texture,
    /** Screen height, 0 to 1, of the line about which the floor mirrors the backdrop. */
    horizon: 0,
    compile: (renderer, act) => passes.find((p) => p.act === act).compile(renderer, target),
    resize(width, height, detail) {
      // Never below 480 rows: the silk's folds turn to stairs, and at that size the saving is nothing.
      const scale = Math.min(1.5, Math.max(detail ? 0.5 : 0.35, 480 / height));
      target.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
      uniforms.uAspect.value = width / height;
      uniforms.uRows.value = target.height;
      uniforms.uPortrait.value = width < height ? 1 : 0;
    },
    render(renderer, camera, { state, time, pointer, accent, dawn }) {
      uniforms.uAccent.value.copy(accent);
      uniforms.uDawn.value = dawn;
      uniforms.uTime.value = time;
      uniforms.uBase.value.set(state.backdrop);
      uniforms.uPointer.value.set(pointer.x, -pointer.y);
      const [x, y] = toScreen(rising.copy(ORB.position).setY(ORB.position.y - (1 - dawn) * 2.2), camera);
      const [, top] = toScreen(rising.setY(rising.y + ORB.radius), camera);
      uniforms.uOrb.value.set(x, y, top - y);
      uniforms.uSubject.value.set(...toScreen(SUBJECT, camera));
      this.horizon = toScreen(v.copy(ORB.position).setY(0), camera)[1];
      // The acts on show add up to one picture.
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.autoClear = false;
      for (const pass of passes) {
        pass.uniforms.uWeight.value = state[pass.weight];
        if (state[pass.weight] > 0.001) pass.render(renderer, target);
      }
      renderer.autoClear = true;
    },
    dispose() {
      passes.forEach((p) => p.dispose());
      target.dispose();
    },
  };
}
