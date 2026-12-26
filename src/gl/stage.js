import * as THREE from 'three';
import { createLightRig, createStudioEnvironment } from './studio.js';
import { createStandins } from './standins.js';
import { disposeTree } from './dispose.js';
import { getQuality } from './quality.js';

/** The single persistent canvas. Throws if WebGL is unavailable; the shop works without it. */
export function createStage(canvas, state, { reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const environment = createStudioEnvironment(renderer);
  scene.environment = environment.texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  const lights = createLightRig();
  const subject = createStandins();
  // Tilts happen about the bottle's middle rather than its foot.
  const pivot = new THREE.Group();
  pivot.position.y = 2;
  subject.group.position.y = -2;
  pivot.add(subject.group);
  scene.add(lights.group, pivot);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.tx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / innerHeight) * 2 - 1;
  };
  if (!reducedMotion) addEventListener('pointermove', onPointer, { passive: true });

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

  return {
    setScent: subject.setScent,
    render(time, dt) {
      if (document.hidden || !width || !height) return;
      const damp = 1 - Math.exp(-2.2 * dt);
      pointer.x += (pointer.tx - pointer.x) * damp;
      pointer.y += (pointer.ty - pointer.y) * damp;

      // Three never tone-maps a plain colour background, so this matches the CSS colour exactly.
      scene.background.set(state.backdrop);
      scene.environmentIntensity = state.env;
      lights.apply(state);

      const portrait = width < height;
      const distance = state.z * Math.max(1, 0.78 / camera.aspect);
      camera.position.set(state.x + pointer.x * 0.35, state.y - pointer.y * 0.2, distance);
      camera.lookAt(0, state.ty, 0);
      // Wide frames slide the subject beside the copy; tall ones lift it above.
      const dx = portrait ? 0 : -state.side * width * 0.5;
      const dy = portrait && state.side ? height * 0.2 : 0;
      camera.setViewOffset(width, height, dx, dy, width, height);

      pivot.rotation.z = -state.roll;
      subject.turn(state.turn + pointer.x * 0.12 + (reducedMotion ? 0 : Math.sin(time * 0.5) * 0.08));
      renderer.render(scene, camera);
    },
    dispose() {
      observer.disconnect();
      removeEventListener('pointermove', onPointer);
      disposeTree(scene);
      environment.dispose();
      renderer.dispose();
    },
  };
}
