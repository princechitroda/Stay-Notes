import * as THREE from 'three';
import { createLightRig, createStudioEnvironment } from './studio.js';
import { createBackdrop } from './backdrop.js';
import { createBottles } from './bottles/index.js';
import { THEMES } from '../data/themes.js';
import { createPost } from './post.js';
import { disposeTree } from './dispose.js';
import { createQuality } from './quality.js';

const TALLEST = 5.06; // the 100 ml bottle, capped
const EYE = 2.4;
const AIM = new THREE.Vector3(0, 2.25, 0);
const DISTANCE = 15.2;
const PAPER = 1.62; // brings the photographed sheet up to the perfume's own colour
const WHITE = new THREE.Color('#ffffff');

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * The bottles on the first screen. They stand still: only the light, and a little of the view, follow the pointer.
 * Throws if WebGL is unavailable; the shop works without it. `room` returns the top and bottom of the space the bottles have.
 */
export function createStage(canvas, { reducedMotion, room }) {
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
  const backdrop = createBackdrop();
  scene.background = backdrop.texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  const post = createPost({ samples: full ? 4 : 2 });
  const bottles = createBottles({ full, behind: backdrop.texture });
  bottles.signature.group.position.set(-0.68, 0, 0.55);
  bottles.travel.group.position.set(1.1, 0, 0.55);
  scene.add(createLightRig(full), bottles.signature.group, bottles.travel.group);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.tx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / innerHeight) * 2 - 1;
  };
  if (!reducedMotion) addEventListener('pointermove', onPointer, { passive: true });

  const paper = new THREE.Color(); // the chosen perfume's, eased into
  let chosen = false;

  let space = null;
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
    space = room();
    for (const part of [backdrop, post]) part.resize(canvas.width, canvas.height, quality.detail);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  /** Stand the bottles, as large as they fit, in the middle of the room the words leave them. */
  function frame() {
    const unit = (d) => height / (2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const wide = (width * 0.62) / 3.2; // the pair is about 3.2 units across
    const distance = DISTANCE * (unit(DISTANCE) / Math.min((0.94 * (space.bottom - space.top)) / TALLEST, wide));
    camera.position.set(pointer.x * 0.35, EYE - pointer.y * 0.2, distance);
    camera.lookAt(AIM);
    camera.setViewOffset(width, height, 0, height / 2 - (space.top + space.bottom) / 2 - (TALLEST / 2 - AIM.y) * unit(distance), width, height);
    camera.updateMatrixWorld();
    bottles.signature.group.rotation.y = bottles.travel.group.rotation.y = -0.08 + pointer.x * 0.12;
  }

  return {
    setScent(scent) {
      bottles.setScent(scent);
      paper.set(THEMES[scent.name].paper).lerp(WHITE, 0.16).multiplyScalar(PAPER);
      if (!chosen) backdrop.tint.copy(paper);
      chosen = true;
    },
    /** Make the first picture ready to show. Shaders are built side by side, off the main thread where possible. */
    async prepare(tell) {
      frame();
      const compile = () => {
        renderer.setRenderTarget(post.target);
        const done = renderer.compileAsync(scene, camera);
        renderer.setRenderTarget(null);
        return done;
      };
      const shaders = Promise.all([backdrop.prepare(renderer), compile(), post.compile(renderer)]);
      tell(0.3);
      // The labels are repainted whenever the fonts arrive, so a slow font never holds the page back.
      await Promise.all([shaders, Promise.race([bottles.ready, pause(1500)])]);
      tell(0.8);
      this.render(0, 0);
      await pause(0);
      tell(1);
    },
    render(now, dt) {
      if (document.hidden || !width || !height) return;
      if (dt) quality.sample(dt);
      const step = reducedMotion && dt ? 1 : dt;
      const damp = 1 - Math.exp(-2.2 * dt);
      pointer.x += (pointer.tx - pointer.x) * damp;
      pointer.y += (pointer.ty - pointer.y) * damp;
      backdrop.tint.lerp(paper, 1 - Math.exp(-5 * step));
      bottles.step(step);
      frame();
      backdrop.render(renderer, camera, reducedMotion ? 20 : now + 20);
      renderer.setRenderTarget(post.target);
      renderer.render(scene, camera);
      post.render(renderer, 0.12, !reducedMotion);
    },
    dispose() {
      observer.disconnect();
      removeEventListener('pointermove', onPointer);
      disposeTree(scene);
      for (const part of [backdrop, post, environment, renderer]) part.dispose();
    },
  };
}
