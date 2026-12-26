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
    uHalo: { value: 0 }, uStone: { value: 0 }, uFlora: { value: 0 }, uRitual: { value: 0 }, uSun: { value: 0 },
    uOrb: { value: new THREE.Vector3() }, uSubject: { value: new THREE.Vector2() }, uPointer: { value: new THREE.Vector2() },
    uAccent: { value: new THREE.Color() }, uDawn: { value: 1 },
  };
  const pass = createPass({ fragmentShader: sceneryFragment, uniforms, defines: { FBM_OCTAVES: full ? 4 : 3 } });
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
    resize(width, height) {
      // Never below 480 rows: the silk's folds turn to stairs, and at that size the saving is nothing.
      const scale = Math.min(1.5, Math.max(full ? 0.5 : 0.55, 480 / height));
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
      uniforms.uHalo.value = state.isHalo;
      uniforms.uStone.value = state.isStone;
      uniforms.uFlora.value = state.isFlora;
      uniforms.uRitual.value = state.isRitual;
      uniforms.uSun.value = state.isCollection;
      uniforms.uPointer.value.set(pointer.x, -pointer.y);
      const [x, y] = toScreen(rising.copy(ORB.position).setY(ORB.position.y - (1 - dawn) * 2.2), camera);
      const [, top] = toScreen(rising.setY(rising.y + ORB.radius), camera);
      uniforms.uOrb.value.set(x, y, top - y);
      uniforms.uSubject.value.set(...toScreen(SUBJECT, camera));
      this.horizon = toScreen(v.copy(ORB.position).setY(0), camera)[1];
      pass.render(renderer, target);
    },
    dispose() {
      pass.dispose();
      target.dispose();
    },
  };
}
