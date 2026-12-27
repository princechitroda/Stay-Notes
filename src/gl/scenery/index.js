import * as THREE from 'three';
import { createPass, createTarget } from '../lib/fullscreen.js';
import { sceneryFragment, worldFragment } from './shader.js';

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
    uAir: { value: new THREE.Color() }, uDawn: { value: 1 }, uHorizon: { value: 0 },
  };
  const ACTS = { stone: 'isStone', flora: 'isFlora', collection: 'isCollection' };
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

  // The first act: one painting per theme, made when a perfume first needs it. Themes that share a scene share
  // its shader, so switching between them costs nothing.
  const worlds = new Map();
  let current = null;
  function paint(theme) {
    if (worlds.has(theme)) return worlds.get(theme);
    const own = Object.fromEntries(['core', 'edge', 'spill', 'detail'].map((k) => [`u${k[0].toUpperCase()}${k.slice(1)}`, { value: new THREE.Color(theme[k]) }]));
    const pass = createPass({
      fragmentShader: worldFragment(theme.scene),
      uniforms: { ...uniforms, ...own, uBase: { value: new THREE.Color(theme.base) }, uVariant: { value: theme.variant }, uWeight: { value: 0 } },
      defines: { FBM_OCTAVES: full ? 4 : 3 },
      additive: true,
    });
    const world = { ...pass, amount: 0, ready: false, started: null };
    world.start = (renderer) => (world.started ??= pass.compile(renderer, target).then(() => (world.ready = true)));
    worlds.set(theme, world);
    return world;
  }
  /** Fade towards the chosen world once it is ready. At most two are ever on screen. */
  function blend(renderer, dt) {
    const next = paint(current);
    if (!next.ready) next.start(renderer);
    let on = [...worlds.values()].filter((w) => w.amount > 0);
    if (!on.length) next.amount = 1;
    else if (next.ready && next.amount < 1) {
      const others = on.filter((w) => w !== next).sort((a, b) => b.amount - a.amount);
      others.slice(1).forEach((w) => (w.amount = 0));
      next.amount = Math.min(1, next.amount + dt * 1.7);
      if (others[0]) others[0].amount = 1 - next.amount;
    }
    on = [...worlds.values()].filter((w) => w.amount > 0);
    return on.map((w) => ({ pass: w, weight: w === next ? smooth(w.amount) : on.length > 1 ? 1 - smooth(next.amount) : 1 }));
  }
  const smooth = (x) => x * x * (3 - 2 * x);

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
    setTheme: (theme) => (current = theme),
    /** Build a theme's shader ahead of time. */
    prepare: (renderer, theme) => paint(theme).start(renderer),
    resize(width, height, detail) {
      // Never below 480 rows: the silk's folds turn to stairs, and at that size the saving is nothing.
      const scale = Math.min(1.5, Math.max(detail ? 0.5 : 0.35, 480 / height));
      target.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
      uniforms.uAspect.value = width / height;
      uniforms.uRows.value = target.height;
      uniforms.uPortrait.value = width < height ? 1 : 0;
    },
    render(renderer, camera, { state, backdrop, time, dt, pointer, air, dawn }) {
      uniforms.uAir.value.copy(air);
      uniforms.uDawn.value = dawn;
      uniforms.uTime.value = time;
      uniforms.uBase.value.copy(backdrop);
      uniforms.uPointer.value.set(pointer.x, -pointer.y);
      const [x, y] = toScreen(rising.copy(ORB.position).setY(ORB.position.y - (1 - dawn) * 2.2), camera);
      const [, top] = toScreen(rising.setY(rising.y + ORB.radius), camera);
      uniforms.uOrb.value.set(x, y, top - y);
      uniforms.uSubject.value.set(...toScreen(SUBJECT, camera));
      this.horizon = uniforms.uHorizon.value = toScreen(rising.copy(ORB.position).setY(0), camera)[1];
      // The acts on show add up to one picture.
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.autoClear = false;
      if (state.isHalo > 0.001) {
        for (const { pass, weight } of blend(renderer, dt)) {
          pass.uniforms.uWeight.value = state.isHalo * weight;
          pass.render(renderer, target);
        }
      } else if (worlds.get(current)?.ready) {
        // Out of sight, the change needs no fade.
        for (const w of worlds.values()) w.amount = w === worlds.get(current) ? 1 : 0;
      }
      for (const pass of passes) {
        pass.uniforms.uWeight.value = state[pass.weight];
        if (state[pass.weight] > 0.001) pass.render(renderer, target);
      }
      renderer.autoClear = true;
    },
    dispose() {
      for (const p of [...passes, ...worlds.values()]) p.dispose();
      target.dispose();
    },
  };
}
