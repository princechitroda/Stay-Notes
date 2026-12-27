import * as THREE from 'three';
import { createLightRig, createStudioEnvironment } from './studio.js';
import { createScenery } from './scenery/index.js';
import { createFloor } from './floor.js';
import { createBottles } from './bottles/index.js';
import { createBasalt } from './sets/basalt.js';
import { createTravertine } from './sets/travertine.js';
import { createBox } from './sets/box.js';
import { createSmoke } from './effects/smoke.js';
import { createPetals } from './effects/petals.js';
import { createDrift } from './effects/drift.js';
import { THEMES } from '../data/themes.js';
import { createPost } from './post.js';
import { disposeTree } from './dispose.js';
import { createQuality } from './quality.js';

// Which part of the timeline's state says that an act is showing.
const SHOWN = { halo: 'isHalo', stone: 'isStone', flora: 'isFlora', collection: 'isCollection' };
const TALLEST = 5.06; // the 100 ml bottle, capped
const AWAY = 9; // far enough to clear the frame
const { clamp, lerp, smootherstep } = THREE.MathUtils;

/** Bottles leave upwards and set pieces sink, so nothing fades or pops between acts. */
function place(object, presence, away) {
  object.visible = presence > 0.001;
  object.position.y = (1 - smootherstep(presence, 0, 1)) * away;
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const idle = () => new Promise((done) => (window.requestIdleCallback ? requestIdleCallback(done, { timeout: 400 }) : setTimeout(done, 60)));

/** Every texture used below `root`. */
function images(root) {
  const found = new Set();
  root.traverse((o) => {
    for (const m of [o.material].flat()) for (const v of Object.values(m ?? {})) if (v?.isTexture && v.image) found.add(v);
  });
  return found;
}

/**
 * The single persistent canvas. Throws if WebGL is unavailable; the shop works without it.
 * `titleBox` returns the Halo Flora title's rectangle, which petals must not cover, `heroRoom` the top and bottom
 * of the space a phone's first screen has for the bottles, and `textBoxes(act)` what an act's floating pieces must
 * leave clear.
 */
export function createStage(canvas, state, { reducedMotion, titleBox, heroRoom, textBoxes }) {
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
  const floor = createFloor({ full, scenery });
  const post = createPost({ samples: full ? 4 : 2 });

  const bottles = createBottles({ full });
  const signature = bottles.signature.group;
  const travel = bottles.travel.group;
  // Tilts happen about the bottle's middle rather than its foot.
  const pivot = new THREE.Group();
  const seat = new THREE.Group();
  pivot.position.y = 2.4;
  seat.position.y = -2.4;
  seat.add(signature, travel);
  pivot.add(seat);

  scene.add(lights.group, floor.mesh, pivot);

  // Everything the first act does not need is made afterwards, so the page opens sooner. Each entry returns the
  // objects it added. An act reached early is simply made on the spot.
  const set = {};
  const BUILD = {
    halo: () => [],
    stone() {
      set.basalt = createBasalt({ full });
      set.smoke = createSmoke({ full });
      scene.add(set.basalt, set.smoke.group);
      return [set.basalt, set.smoke.group];
    },
    flora() {
      set.petals = createPetals();
      scene.add(set.petals.group);
      return [set.petals.group];
    },
    collection: buildPlinth,
  };
  const built = {};
  const make = (act) => (built[act] ??= BUILD[act]());

  function buildPlinth() {
    const travertine = new THREE.Group();
    travertine.add(createTravertine({ full, radius: 2.55, height: 6 }));
    const { box, print } = createBox({ grain: bottles.grain, full });
    // One design, two sizes: each bottle brings its own box.
    const boxes = { signature: new THREE.Group(), travel: new THREE.Group() };
    boxes.signature.add(box);
    boxes.travel.add(box.clone());
    boxes.signature.children[0].scale.setScalar(2.02);
    boxes.travel.children[0].scale.setScalar(1.52);
    for (const b of Object.values(boxes)) {
      b.position.set(0.95, 0, -0.85);
      b.rotation.y = -0.34;
      travertine.add(b);
    }
    Object.assign(set, { travertine, boxes });
    bottles.ready.then(print);
    scene.add(travertine);
    return [travertine];
  }

  let disposed = false;
  let turnOf = 0;

  const pointer = { x: 0, y: 0, tx: 0, ty: 0, px: null };
  const onPointer = (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.tx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / innerHeight) * 2 - 1;
    pointer.px = { x: e.clientX, y: e.clientY };
  };
  if (!reducedMotion) addEventListener('pointermove', onPointer, { passive: true });

  // 0 shows the 20 ml on the plinth, 1 the 100 ml.
  const focus = { value: 0, target: 0 };
  const feet = [1, 0.5].map((radius) => ({ x: 0, z: 0, radius, presence: 0 }));

  // The chosen perfume's theme lights every act but Halo Flora's own. Colours ease from one perfume to the next.
  const TINTS = ['base', 'core', 'edge', 'spill', 'rim', 'wash'];
  const themed = Object.fromEntries(TINTS.map((k) => [k, new THREE.Color()]));
  const goal = Object.fromEntries(TINTS.map((k) => [k, new THREE.Color()]));
  let theme = null;
  const backdrop = new THREE.Color();
  const rim = new THREE.Color();
  const glow = new THREE.Color();
  const warm = new THREE.Color('#ffd9ab');
  const opening = { value: 1 }; // 0 to 1 as the first scene rises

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
    for (const part of [scenery, floor, post]) part.resize(canvas.width, canvas.height, quality.detail);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function arrange(time, dt) {
    const step = dt * 1.6;
    focus.value = reducedMotion ? focus.target : focus.value + clamp(focus.target - focus.value, -step, step);
    // One bottle clears the frame before the other lands.
    const big = clamp(focus.value * 2 - 1, 0, 1);
    const small = clamp(1 - focus.value * 2, 0, 1);

    place(signature, lerp(1, big, state.solo), AWAY);
    place(travel, lerp(state.travel, small, state.solo), AWAY);
    if (set.basalt) place(set.basalt, state.basalt, -AWAY);
    if (set.travertine) {
      place(set.travertine, state.travertine, -AWAY);
      place(set.boxes.signature, big, AWAY);
      place(set.boxes.travel, small, AWAY);
    }
    signature.position.x = state.signatureX;
    travel.position.x = state.travelX;
    travel.position.z = signature.position.z = 0.55;
    [signature, travel].forEach((bottle, i) => {
      feet[i].x = bottle.position.x;
      feet[i].z = bottle.position.z;
      feet[i].presence = bottle.visible ? Math.exp(-bottle.position.y * 2) : 0;
    });

    const turn = state.turn + pointer.x * 0.12 + (reducedMotion ? 0 : Math.sin(time * 0.5) * 0.06);
    signature.rotation.y = travel.rotation.y = turn;
    pivot.rotation.z = -state.roll;
  }

  function frame() {
    const portrait = width < height;
    // On tall screens the collection keeps only the top of the frame for the bottle.
    const docked = portrait ? state.solo : 0;
    let distance = state.z * (portrait ? Math.max(1.6, 0.78 / camera.aspect) : 1) * (1 + (0.42 + 0.5 * focus.value) * docked) + (1 - opening.value) * 2.4;
    // On phones and in short windows the first act fits the bottles between the header and the controls.
    const fit = portrait || height < 660 ? state.isHalo : 0;
    const unit = (d) => height / (2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    if (fit) distance *= lerp(1, Math.max(1, (TALLEST * unit(distance)) / (0.92 * (room.bottom - room.top))), fit);
    aim.set(0, state.ty, 0);
    camera.position.set(state.x + pointer.x * 0.35, state.y - pointer.y * 0.2, distance);
    camera.lookAt(aim);
    // Wide frames slide the subject beside the copy; tall ones lift it above.
    const dx = portrait ? 0 : -state.side * width * 0.5;
    let dy = portrait ? height * lerp(state.side ? (height < 720 ? 0.15 : 0.18) : 0.07, 0.28, docked) : 0;
    if (fit) dy = lerp(dy, height / 2 - (room.top + room.bottom) / 2 - (TALLEST / 2 - state.ty) * unit(distance), fit);
    camera.setViewOffset(width, height, dx, dy, width, height);
    camera.updateMatrixWorld();
    return portrait;
  }

  /** Dress the lights, air and backdrop for the act on show and the chosen perfume. */
  function paint(dt) {
    const settle = reducedMotion ? 1 : 1 - Math.exp(-4 * dt);
    for (const k of TINTS) themed[k].lerp(goal[k], settle);
    backdrop.set(state.backdrop).lerp(themed.base, state.isHalo).lerp(themed.wash, state.isCollection);
    rim.set(state.rimColor).lerp(themed.rim, state.isHalo + state.isStone * 0.9 + state.isCollection * 0.6);
    lights.apply(state, rim);
    // The liquid is lit by what stands behind it, kept near white light so that its own colour stays true.
    glow.copy(rim).lerp(warm, 0.6 * (state.isHalo + state.isStone));
    bottles.light(backdrop, glow, state.glow * lerp(0.35, 1, opening.value));
    set.smoke?.tint(themed.rim, themed.edge);
  }

  const compile = (object) => {
    renderer.setRenderTarget(post.target);
    const done = renderer.compileAsync(object, camera, scene);
    renderer.setRenderTarget(null);
    return done;
  };

  const drift = createDrift({ full, compile });
  scene.add(drift.group);
  let ready = false; // the pieces join once the opening has played

  return {
    opening,
    /** Build what a perfume needs before it is chosen, so that stepping to it is instant. */
    async anticipate(scents) {
      for (const { name } of scents) {
        await idle();
        if (disposed) return;
        await Promise.all([scenery.prepare(renderer, THEMES[name]), THEMES[name].pieces && drift.make(THEMES[name].pieces)]);
      }
    },
    setScent(scent) {
      bottles.setScent(scent);
      const first = !theme;
      theme = THEMES[scent.name];
      for (const k of TINTS) {
        goal[k].set(theme[k]);
        if (first) themed[k].copy(goal[k]);
      }
      scenery.setTheme(theme);
      drift.set(theme);
    },
    /** Make the first act ready to show. Its shaders are built side by side, off the main thread where possible. */
    async prepare(tell) {
      frame();
      const shaders = Promise.all([scenery.prepare(renderer, theme), compile(scene), post.compile(renderer)]);
      tell(0.3);
      // The labels are repainted whenever the fonts arrive, so a slow font never holds the page back.
      await Promise.all([shaders, Promise.race([bottles.ready, pause(1500)])]);
      tell(0.8);
      this.render(0, 0, 0);
      await pause(0);
      tell(1);
    },
    /** Make the remaining acts, one at a time, while the first is on screen. */
    async finish() {
      ready = true;
      for (const act of ['stone', 'flora', 'collection']) {
        await idle();
        if (disposed) return;
        const objects = make(act);
        await idle();
        if (disposed) return;
        await Promise.all([scenery.compile(renderer, act), ...objects.map((o) => compile(o))]);
        for (const o of objects) {
          for (const image of images(o)) {
            await idle();
            if (disposed) return;
            renderer.initTexture(image);
          }
        }
      }
    },
    setSize: (size) => {
      focus.target = size === '100 ml' ? 1 : 0;
    },
    /** `progress` is story progress, 0 to 1. */
    render(now, dt, progress) {
      if (document.hidden || !width || !height) return;
      if (dt) quality.sample(dt);
      for (const act in SHOWN) if (state[SHOWN[act]] > 0.001) make(act);
      const time = reducedMotion ? 20 : now + 20;
      const damp = 1 - Math.exp(-2.2 * dt);
      pointer.x += (pointer.tx - pointer.x) * damp;
      pointer.y += (pointer.ty - pointer.y) * damp;

      scene.environmentIntensity = state.env;
      paint(reducedMotion ? 1 : dt);
      bottles.step(reducedMotion ? 1 : dt);
      arrange(time, dt);
      const portrait = frame();

      set.smoke?.update(time, state.isStone);
      set.petals?.update({
        time, dt, camera, width, height, portrait,
        presence: state.isFlora,
        travel: clamp((progress - 0.4) / 0.2, 0, 1),
        clear: state.isFlora > 0.001 ? titleBox() : null,
        pointer: pointer.px,
      });

      const stand = ready ? Math.max(state.isHalo, state.isCollection) : 0;
      drift.update({
        time, dt: reducedMotion ? 1 : dt, camera, width, height, portrait,
        presence: stand > 0.5 ? smootherstep(stand, 0.5, 1) : 0,
        clear: stand > 0.5 ? textBoxes(state.isHalo > 0.5 ? 'halo' : 'collection') : [],
        beside: state.isCollection > 0.5,
      });

      scenery.render(renderer, camera, { state, backdrop, time, dt: reducedMotion ? 1 : dt, pointer, air: themed.spill, dawn: opening.value });
      floor.render(renderer, scene, camera, aim, state, feet, quality.detail || turnOf++ % 2 === 0);
      renderer.setRenderTarget(post.target);
      renderer.render(scene, camera);
      post.render(renderer, state.bloom, !reducedMotion);
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      removeEventListener('pointermove', onPointer);
      disposeTree(scene);
      for (const part of [scenery, floor, post, environment, renderer]) part.dispose();
    },
  };
}
