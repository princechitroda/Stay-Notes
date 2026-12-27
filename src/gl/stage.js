import * as THREE from 'three';
import { createLightRig, createStudioEnvironment } from './studio.js';
import { createScenery } from './scenery/index.js';
import { createBottles } from './bottles/index.js';
import { createSmoke } from './effects/smoke.js';
import { THEMES } from '../data/themes.js';
import { createPost } from './post.js';
import { disposeTree } from './dispose.js';
import { createQuality } from './quality.js';

const TALLEST = 5.06; // the 100 ml bottle, capped
const AWAY = 9; // far enough to clear the frame
const { clamp, lerp, smootherstep } = THREE.MathUtils;

/** Bottles leave upwards, so nothing fades or pops between scenes. */
function place(object, presence, away) {
  object.visible = presence > 0.001;
  object.position.y = (1 - smootherstep(presence, 0, 1)) * away;
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const idle = () => new Promise((done) => (window.requestIdleCallback ? requestIdleCallback(done, { timeout: 400 }) : setTimeout(done, 60)));

/**
 * The single persistent canvas. Throws if WebGL is unavailable; the shop works without it.
 * `heroRoom` returns the top and bottom of the space a phone's first screen has for the bottles.
 */
export function createStage(canvas, state, { reducedMotion, heroRoom }) {
  const quality = createQuality(() => resize());
  const { full } = quality;
  // The scene is antialiased in its own buffer, then finished onto the canvas.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  // Neutral keeps the label ivory, foil and backdrop colours true; it only rolls off the highlights.
  renderer.toneMapping = THREE.NeutralToneMapping;
  // Checking for errors makes the browser wait for each shader in turn.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  const environment = createStudioEnvironment(renderer);
  scene.environment = environment.texture;
  const scenery = createScenery({ full });
  scene.background = scenery.texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  const aim = new THREE.Vector3();
  const lights = createLightRig(full);
  const post = createPost({ samples: full ? 4 : 2 });

  const bottles = createBottles({ full, behind: scenery.texture });
  const signature = bottles.signature.group;
  const travel = bottles.travel.group;
  scene.add(lights.group, signature, travel);

  // The second scene's smoke is made while the first is on show, so the page opens sooner. Reached early, it is simply
  // made on the spot.
  let smoke = null;
  function makeSmoke() {
    if (!smoke) scene.add((smoke = createSmoke({ full })).group);
    return smoke.group;
  }

  let disposed = false;

  const pointer = { x: 0, y: 0, tx: 0, ty: 0, px: null };
  const onPointer = (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.tx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / innerHeight) * 2 - 1;
    pointer.px = { x: e.clientX, y: e.clientY };
  };
  if (!reducedMotion) addEventListener('pointermove', onPointer, { passive: true });

  // The chosen perfume's theme lights both scenes. Colours ease from one perfume to the next.
  const TINTS = ['edge', 'spill', 'rim'];
  const themed = Object.fromEntries(TINTS.map((k) => [k, new THREE.Color()]));
  const goal = Object.fromEntries(TINTS.map((k) => [k, new THREE.Color()]));
  let theme = null;
  let chosen = '';
  const rim = new THREE.Color();
  const glow = new THREE.Color();
  const warm = new THREE.Color('#ffd9ab');
  const opening = { value: 1 }; // 0 to 1 as the first scene lights up

  let room = null;
  let width = 0;
  let height = 0;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(quality.dpr(width, height));
    renderer.transmissionResolutionScale = quality.detail ? 0.6 : 0.4; // only the liquid is seen through it
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    room = heroRoom();
    for (const part of [scenery, post]) part.resize(canvas.width, canvas.height, quality.detail);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function arrange(time) {
    place(travel, state.travel, AWAY);
    signature.position.x = state.signatureX;
    travel.position.x = state.travelX;
    travel.position.z = signature.position.z = 0.55;
    const turn = state.turn + pointer.x * 0.12 + (reducedMotion ? 0 : Math.sin(time * 0.5) * 0.06);
    signature.rotation.y = travel.rotation.y = turn;
  }

  function frame() {
    const portrait = width < height;
    let distance = state.z * (portrait ? Math.max(1.6, 0.78 / camera.aspect) : 1) + (1 - opening.value) * 2.4;
    // On phones and in short windows the first act fits the bottles between the header and the controls.
    const fit = portrait || height < 660 ? state.isHalo : 0;
    const unit = (d) => height / (2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    if (fit) distance *= lerp(1, Math.max(1, (TALLEST * unit(distance)) / (0.92 * (room.bottom - room.top))), fit);
    aim.set(0, state.ty, 0);
    camera.position.set(state.x + pointer.x * 0.35, state.y - pointer.y * 0.2, distance);
    camera.lookAt(aim);
    // Wide frames slide the subject beside the copy; tall ones lift it above.
    const dx = portrait ? 0 : -state.side * width * 0.5;
    let dy = portrait ? height * (state.side ? (height < 720 ? 0.15 : 0.18) : 0.07) : 0;
    if (fit) dy = lerp(dy, height / 2 - (room.top + room.bottom) / 2 - (TALLEST / 2 - state.ty) * unit(distance), fit);
    camera.setViewOffset(width, height, dx, dy, width, height);
    camera.updateMatrixWorld();
  }

  /** Dress the lights and air for the act on show and the chosen perfume. */
  function paint(dt) {
    const settle = reducedMotion ? 1 : 1 - Math.exp(-4 * dt);
    for (const k of TINTS) themed[k].lerp(goal[k], settle);
    rim.set(state.rimColor).lerp(themed.rim, state.isHalo + state.isStone * 0.9);
    lights.apply(state, rim);
    // The liquid is lit by what stands behind it, kept near white light so that its own colour stays true.
    glow.copy(rim).lerp(warm, 0.6);
    bottles.light(glow, state.glow * lerp(0.35, 1, opening.value));
    smoke?.tint(themed.rim, themed.edge);
  }

  const compile = (object) => {
    renderer.setRenderTarget(post.target);
    const done = renderer.compileAsync(object, camera, scene);
    renderer.setRenderTarget(null);
    return done;
  };

  return {
    opening,
    /** Build what a perfume needs before it is chosen, so that stepping to it is instant. */
    async anticipate(scents) {
      for (const { name } of scents) {
        await idle();
        if (disposed) return;
        await scenery.prepare(renderer, name, THEMES[name]);
      }
    },
    setScent(scent) {
      chosen = scent.name;
      bottles.setScent(scent);
      const first = !theme;
      theme = THEMES[scent.name];
      for (const k of TINTS) {
        goal[k].set(theme[k]);
        if (first) themed[k].copy(goal[k]);
      }
      scenery.setScent(chosen, theme);
    },
    /** Make the first scene ready to show. Its shaders are built side by side, off the main thread where possible. */
    async prepare(tell) {
      frame();
      const shaders = Promise.all([scenery.prepare(renderer, chosen, theme), compile(scene), post.compile(renderer)]);
      tell(0.3);
      // The labels are repainted whenever the fonts arrive, so a slow font never holds the page back.
      await Promise.all([shaders, Promise.race([bottles.ready, pause(1500)])]);
      tell(0.8);
      this.render(0, 0);
      await pause(0);
      tell(1);
    },
    /** Make the second scene while the first is on screen. */
    async finish() {
      await idle();
      if (disposed) return;
      await Promise.all([scenery.finish(renderer), compile(makeSmoke())]);
    },
    render(now, dt) {
      if (document.hidden || !width || !height) return;
      if (dt) quality.sample(dt);
      if (state.isStone > 0.001) makeSmoke();
      const time = reducedMotion ? 20 : now + 20;
      const damp = 1 - Math.exp(-2.2 * dt);
      pointer.x += (pointer.tx - pointer.x) * damp;
      pointer.y += (pointer.ty - pointer.y) * damp;

      scene.environmentIntensity = state.env;
      paint(reducedMotion ? 1 : dt);
      bottles.step(reducedMotion ? 1 : dt);
      arrange(time);
      frame();

      smoke?.update(time, state.isStone);
      scenery.render(renderer, camera, { state, time, dt: reducedMotion && dt ? 1 : dt, air: themed.spill, dawn: opening.value });
      renderer.setRenderTarget(post.target);
      renderer.render(scene, camera);
      post.render(renderer, state.bloom, !reducedMotion);
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      removeEventListener('pointermove', onPointer);
      disposeTree(scene);
      for (const part of [scenery, post, environment, renderer]) part.dispose();
    },
  };
}
