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
import { createMist } from './effects/mist.js';
import { createPost } from './post.js';
import { disposeTree } from './dispose.js';
import { createQuality } from './quality.js';
import { NOTE_LIGHT } from '../data/notes.js';

// Which part of the timeline's state says that an act is showing.
const SHOWN = { halo: 'isHalo', stone: 'isStone', flora: 'isFlora', ritual: 'isRitual', collection: 'isCollection' };
const TALLEST = 5.06; // the 100 ml bottle, capped
const AWAY = 9; // far enough to clear the frame
const { clamp, lerp, smootherstep, smoothstep } = THREE.MathUtils;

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
 * `titleBox` returns the Halo Flora title's rectangle, which petals must not cover, and `heroRoom` the top and
 * bottom of the space a phone's first screen has for the bottles.
 */
export function createStage(canvas, state, { reducedMotion, titleBox, heroRoom }) {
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
  const set = { company: [] };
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
    ritual() {
      set.company = bottles.addLineup();
      set.mist = createMist({ full });
      set.mist.points.position.set(0, 4.22, 0.2);
      seat.add(...set.company);
      signature.add(set.mist.points);
      return [...set.company, set.mist.points, ...bottles.signature.works];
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
  const feet = [1, 0.5, 0.5, 0.5].map((radius) => ({ x: 0, z: 0, radius, presence: 0 }));

  // Light that answers the visitor: the chosen note in the ritual act, the scent's own colour at the plinth.
  const noteColor = new THREE.Color(NOTE_LIGHT.top);
  const noteTarget = noteColor.clone();
  const scentColor = new THREE.Color('#F1DFB4');
  const scentTarget = scentColor.clone();
  const rim = new THREE.Color();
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
    set.company.forEach((bottle, i) => {
      // Nearer bottles travel further, which reads as depth.
      bottle.visible = state.lineup > 0.001 && width >= height;
      bottle.position.set(2.32 + i * 1.12 + (1 - state.lineup) * (4.5 + i * 2.6), travel.position.y, 0.3 - i * 0.3);
      bottle.rotation.y = -0.12 - i * 0.08 + (1 - state.lineup) * 1.4 + pointer.x * 0.12;
    });
    [signature, travel, ...set.company].forEach((bottle, i) => {
      feet[i].x = bottle.position.x;
      feet[i].z = bottle.position.z;
      feet[i].presence = bottle.visible ? Math.exp(-bottle.position.y * 2) : 0;
    });

    const turn = state.turn + pointer.x * 0.12 + (reducedMotion ? 0 : Math.sin(time * 0.5) * 0.06);
    signature.rotation.y = travel.rotation.y = turn;
    pivot.rotation.z = -state.roll;
    bottles.signature.uncap(state.uncap);
  }

  function frame() {
    const portrait = width < height;
    // On tall screens the collection keeps only the top of the frame for the bottle.
    const docked = portrait ? state.solo : 0;
    let distance = state.z * (portrait ? Math.max(1.6, 0.78 / camera.aspect) : 1) * (1 + (0.42 + 0.5 * focus.value) * docked + (portrait ? 0.14 * state.isRitual : 0)) + (1 - opening.value) * 2.4;
    // On phones the first act fits the bottles between the header and the controls.
    const fit = portrait || height < 500 ? state.isHalo : 0;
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

  const compile = (object) => {
    renderer.setRenderTarget(post.target);
    const done = renderer.compileAsync(object, camera, scene);
    renderer.setRenderTarget(null);
    return done;
  };

  return {
    opening,
    setScent(scent) {
      bottles.setScent(scent);
      scentTarget.set(scent.liquid);
    },
    setNote: (key) => noteTarget.set(NOTE_LIGHT[key]),
    /** Make the first act ready to show. Its shaders are built side by side, off the main thread where possible. */
    async prepare(tell) {
      frame();
      scenery.compile(renderer, 'halo');
      const shaders = Promise.all([compile(scene), post.compile(renderer)]);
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
      for (const act of ['stone', 'flora', 'ritual', 'collection']) {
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
      const settle = reducedMotion ? 1 : 1 - Math.exp(-4 * dt);
      noteColor.lerp(noteTarget, settle);
      scentColor.lerp(scentTarget, settle);
      rim.set(state.rimColor).lerp(noteColor, state.isRitual * 0.85).lerp(scentColor, state.solo * 0.6);
      lights.apply(state, rim);
      bottles.light(state.backdrop, rim, state.glow * lerp(0.35, 1, opening.value));
      bottles.step(reducedMotion ? 1 : dt);
      arrange(time, dt);
      const portrait = frame();

      set.smoke?.update(time, state.isStone);
      set.mist?.update(time, smoothstep(state.uncap, 0.3, 0.95) * state.isRitual, rim, canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360)));
      set.petals?.update({
        time, dt, camera, width, height, portrait,
        presence: state.isFlora,
        travel: clamp((progress - 0.4) / 0.2, 0, 1),
        clear: state.isFlora > 0.001 ? titleBox() : null,
        pointer: pointer.px,
      });

      scenery.render(renderer, camera, { state, time, pointer, accent: rim, dawn: opening.value });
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
