import * as THREE from 'three';
import { createLightRig, createStudioEnvironment } from './studio.js';
import { createBottles } from './bottles/index.js';
import { createBasalt } from './sets/basalt.js';
import { createTravertine } from './sets/travertine.js';
import { createBox } from './sets/box.js';
import { disposeTree } from './dispose.js';
import { getQuality } from './quality.js';

const AWAY = 9; // far enough to clear the frame
const smooth = (t) => THREE.MathUtils.smootherstep(t, 0, 1);

/** Bottles leave upwards and set pieces sink, so nothing fades or pops between acts. */
function place(object, presence, away) {
  object.visible = presence > 0.001;
  object.position.y = (1 - smooth(presence)) * away;
}

/** The single persistent canvas. Throws if WebGL is unavailable; the shop works without it. */
export function createStage(canvas, state, { reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  // Neutral keeps the label ivory, foil and backdrop colours true; it only rolls off the highlights.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;

  const full = getQuality().tier === 'full';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const environment = createStudioEnvironment(renderer);
  scene.environment = environment.texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  const lights = createLightRig(full);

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

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ transparent: true }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(lights.group, pivot, basalt, travertine, floor);

  let disposed = false;
  const ready = bottles.ready.then(() => {
    if (!disposed) print();
  });

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.tx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / innerHeight) * 2 - 1;
  };
  if (!reducedMotion) addEventListener('pointermove', onPointer, { passive: true });

  // 0 shows the 20 ml on the plinth, 1 the 100 ml.
  const focus = { value: 0, target: 0 };

  let width = 0;
  let height = 0;
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const quality = getQuality();
    renderer.setPixelRatio(quality.dpr);
    renderer.transmissionResolutionScale = quality.transmissionScale;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function arrange(time, dt) {
    const step = dt * 1.6;
    focus.value = reducedMotion ? focus.target : focus.value + THREE.MathUtils.clamp(focus.target - focus.value, -step, step);
    // One bottle clears the frame before the other lands.
    const big = THREE.MathUtils.clamp(focus.value * 2 - 1, 0, 1);
    const small = THREE.MathUtils.clamp(1 - focus.value * 2, 0, 1);

    place(signature, THREE.MathUtils.lerp(1, big, state.solo), AWAY);
    place(travel, THREE.MathUtils.lerp(state.travel, small, state.solo), AWAY);
    place(boxes.signature, big, AWAY);
    place(boxes.travel, small, AWAY);
    place(basalt, state.basalt, -AWAY);
    place(travertine, state.travertine, -AWAY);
    signature.position.x = state.signatureX;
    travel.position.x = state.travelX;
    travel.position.z = signature.position.z = 0.55;

    const turn = state.turn + pointer.x * 0.12 + (reducedMotion ? 0 : Math.sin(time * 0.5) * 0.06);
    signature.rotation.y = travel.rotation.y = turn;
    pivot.rotation.z = -state.roll;
    bottles.signature.uncap(state.uncap);

    floor.visible = state.floor > 0.001;
    floor.material.opacity = state.floor;
  }

  return {
    ready,
    setScent: bottles.setScent,
    setSize: (size) => {
      focus.target = size === '100 ml' ? 1 : 0;
    },
    render(time, dt) {
      if (document.hidden || !width || !height) return;
      const damp = 1 - Math.exp(-2.2 * dt);
      pointer.x += (pointer.tx - pointer.x) * damp;
      pointer.y += (pointer.ty - pointer.y) * damp;

      // Three never tone-maps a plain colour background, so this matches the CSS colour exactly.
      scene.background.set(state.backdrop);
      scene.environmentIntensity = state.env;
      lights.apply(state);
      bottles.light(state.backdrop, state.rimColor, state.glow);
      arrange(time, dt);

      const portrait = width < height;
      const distance = state.z * Math.max(1, 0.78 / camera.aspect);
      camera.position.set(state.x + pointer.x * 0.35, state.y - pointer.y * 0.2, distance);
      camera.lookAt(0, state.ty, 0);
      // Wide frames slide the subject beside the copy; tall ones lift it above.
      const dx = portrait ? 0 : -state.side * width * 0.5;
      const dy = portrait && state.side ? height * 0.2 : 0;
      camera.setViewOffset(width, height, dx, dy, width, height);
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      removeEventListener('pointermove', onPointer);
      disposeTree(scene);
      environment.dispose();
      renderer.dispose();
    },
  };
}
