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

const AWAY = 9; // far enough to clear the frame
const { clamp, lerp, smootherstep, smoothstep } = THREE.MathUtils;

/** Bottles leave upwards and set pieces sink, so nothing fades or pops between acts. */
function place(object, presence, away) {
  object.visible = presence > 0.001;
  object.position.y = (1 - smootherstep(presence, 0, 1)) * away;
}

/**
 * The single persistent canvas. Throws if WebGL is unavailable; the shop works without it.
 * `titleBox` returns the Halo Flora title's rectangle, which petals must not cover.
 */
export function createStage(canvas, state, { reducedMotion, titleBox }) {
  const quality = createQuality(() => resize());
  const { full } = quality;
  // On the full tier the scene is antialiased in its own buffer before bloom.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !full, powerPreference: 'high-performance' });
  // Neutral keeps the label ivory, foil and backdrop colours true; it only rolls off the highlights.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.transmissionResolutionScale = full ? 1 : 0.5;

  const scene = new THREE.Scene();
  const environment = createStudioEnvironment(renderer);
  scene.environment = environment.texture;
  const scenery = createScenery({ full });
  scene.background = scenery.texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  const aim = new THREE.Vector3();
  const lights = createLightRig(full);
  const floor = createFloor({ full, scenery });
  const post = full ? createPost() : null;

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

  const basalt = createBasalt({ full });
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

  const smoke = createSmoke({ full });
  const petals = createPetals();
  const mist = createMist({ full });
  mist.points.position.set(0, 4.22, 0.2);
  signature.add(mist.points);
  scene.add(lights.group, floor.mesh, pivot, basalt, travertine, smoke.group, petals.group);

  let disposed = false;
  const ready = bottles.ready.then(() => {
    if (!disposed) print();
  });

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
  const feet = [
    { x: 0, z: 0, radius: 1, presence: 0 },
    { x: 0, z: 0, radius: 0.5, presence: 0 },
  ];

  let width = 0;
  let height = 0;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(quality.dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    for (const part of [scenery, floor, post]) part?.resize(canvas.width, canvas.height);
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
    place(boxes.signature, big, AWAY);
    place(boxes.travel, small, AWAY);
    place(basalt, state.basalt, -AWAY);
    place(travertine, state.travertine, -AWAY);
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
    bottles.signature.uncap(state.uncap);
  }

  function frame() {
    const portrait = width < height;
    const distance = state.z * Math.max(1, 0.78 / camera.aspect);
    aim.set(0, state.ty, 0);
    camera.position.set(state.x + pointer.x * 0.35, state.y - pointer.y * 0.2, distance);
    camera.lookAt(aim);
    // Wide frames slide the subject beside the copy; tall ones lift it above.
    const dx = portrait ? 0 : -state.side * width * 0.5;
    const dy = portrait && state.side ? height * 0.2 : 0;
    camera.setViewOffset(width, height, dx, dy, width, height);
    camera.updateMatrixWorld();
    return portrait;
  }

  return {
    ready,
    setScent: bottles.setScent,
    setSize: (size) => {
      focus.target = size === '100 ml' ? 1 : 0;
    },
    /** `progress` is story progress, 0 to 1. */
    render(now, dt, progress) {
      if (document.hidden || !width || !height) return;
      quality.sample(dt);
      const time = reducedMotion ? 20 : now + 20;
      const damp = 1 - Math.exp(-2.2 * dt);
      pointer.x += (pointer.tx - pointer.x) * damp;
      pointer.y += (pointer.ty - pointer.y) * damp;

      scene.environmentIntensity = state.env;
      lights.apply(state);
      bottles.light(state.backdrop, state.rimColor, state.glow);
      arrange(time, dt);
      const portrait = frame();

      smoke.update(time, state.isStone);
      mist.update(time, smoothstep(state.uncap, 0.3, 0.95) * state.isRitual, state.rimColor, canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360)));
      petals.update({
        time, dt, camera, width, height, portrait,
        presence: state.isFlora,
        travel: clamp((progress - 0.4) / 0.2, 0, 1),
        clear: state.isFlora > 0.001 ? titleBox() : null,
        pointer: pointer.px,
      });

      scenery.render(renderer, camera, state, time, pointer);
      floor.render(renderer, scene, camera, aim, state, feet);
      renderer.setRenderTarget(post?.target ?? null);
      renderer.render(scene, camera);
      post?.render(renderer, state.bloom, !reducedMotion);
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      removeEventListener('pointermove', onPointer);
      disposeTree(scene);
      for (const part of [scenery, floor, post, environment, renderer]) part?.dispose();
    },
  };
}
