import * as THREE from 'three';
import { createPass, createTarget } from './lib/fullscreen.js';
import { NOISE } from './lib/glsl.js';
import { PLATES, plateFor } from '../data/plates.js';
import wide from '../assets/backdrop/wide.webp';
import tall from '../assets/backdrop/tall.webp';

const FILES = { wide, tall };
const FOOT = new THREE.Vector3(0, 0, 0.55); // where the bottles stand

const fragmentShader = /* glsl */ `
varying vec2 vUv;
uniform float uTime, uAspect;
uniform sampler2D uPlate;
uniform vec4 uWindow;   // the picture's left and lower edge, width and height, in scene units
uniform vec2 uFoot;     // where the bottles stand on screen
uniform float uUnit;    // screen heights to one scene unit
uniform vec2 uMoved;    // how far the camera is from where the picture was taken
uniform float uEye;
uniform vec3 uTint;
${NOISE}

// Cancels the renderer's Neutral tone mapping, so the picture keeps its own.
vec3 unmap(vec3 c) {
  const float start = 0.76, d = 0.24;
  c = max(c, 0.0);
  float peak = max(c.r, max(c.g, c.b));
  if (peak > 0.975) { c *= 0.975 / peak; peak = 0.975; }
  if (peak > start) {
    float raw = d * d / (1.0 - peak) - d + start;
    float g = 1.0 - 1.0 / (0.15 * (raw - peak) + 1.0);
    c = max((c - g * peak) / (1.0 - g), 0.0) * raw / peak;
  }
  float low = min(c.r, min(c.g, c.b));
  return c + (low < 0.04 ? sqrt(low / 6.25) - low : 0.04);
}

void main() {
  vec2 at = (vec2(vUv.x * uAspect, vUv.y) - uFoot) / uUnit;
  // A floor point's shift grows evenly from none at the bottles to all of it at the horizon; what stands behind is nearer.
  at += uMoved * clamp(at.y / uEye, -2.0, 0.35);
  vec3 col = texture2D(uPlate, (at - uWindow.xy) / uWindow.zw).rgb * uTint;
  // Light through moving leaves.
  col *= 1.0 + 0.05 * (vnoise(vec3(at * 0.42 + vec2(uTime * 0.05, 0.0), uTime * 0.13)) - 0.5);
  col *= 1.0 + (hash13(vec3(gl_FragCoord.xy, 1.0)) - 0.5) * 0.02; // breaks up bands
  gl_FragColor = vec4(unmap(col), 1.0);
}`;

/** Paper behind the bottles, drawn once a frame into one picture, which the scene and the glass both read. */
export function createBackdrop() {
  const target = createTarget();
  const uniforms = {
    uTime: { value: 0 }, uAspect: { value: 1 }, uPlate: { value: null }, uWindow: { value: new THREE.Vector4() }, uFoot: { value: new THREE.Vector2() },
    uUnit: { value: 1 }, uMoved: { value: new THREE.Vector2() }, uEye: { value: 1 }, uTint: { value: new THREE.Color() },
  };
  const pass = createPass({ fragmentShader, uniforms });
  const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', colorSpaceConversion: 'none' });
  const textures = {}; // by shape
  const started = {};
  let shape = 'wide';

  /** Fetch the picture for the window's shape. If it cannot be had, asking again tries again. */
  function prepare(renderer) {
    const wanted = shape;
    return (started[wanted] ??= loader.loadAsync(FILES[wanted]).then((image) => {
      const texture = new THREE.Texture(image);
      texture.flipY = false; // already upright
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping; // very wide or tall windows see past the edge
      texture.needsUpdate = true;
      renderer.initTexture(texture);
      textures[wanted] = texture;
    }).catch((error) => {
      started[wanted] = null;
      throw error;
    }));
  }

  const v = new THREE.Vector3();
  const toScreen = (point, camera, out) => {
    v.copy(point).project(camera);
    return out.set((v.x * 0.5 + 0.5) * uniforms.uAspect.value, v.y * 0.5 + 0.5);
  };

  return {
    texture: target.texture,
    tint: uniforms.uTint.value,
    prepare: (renderer) => Promise.all([pass.compile(renderer, target), prepare(renderer)]),
    resize(width, height, detail) {
      shape = plateFor(width, height);
      const scale = detail ? 0.8 : 0.6;
      target.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
      uniforms.uAspect.value = width / height;
    },
    render(renderer, camera, time) {
      if (!textures[shape]) prepare(renderer).catch(() => {});
      const ready = textures[shape] ? shape : Object.keys(textures)[0]; // the other shape will do while a turned phone fetches its own
      if (!ready) return;
      const plate = PLATES[ready];
      uniforms.uPlate.value = textures[ready];
      uniforms.uWindow.value.set(plate.left, plate.low, plate.width, plate.height);
      uniforms.uEye.value = plate.eye;
      uniforms.uMoved.value.set(-camera.position.x, plate.eye - camera.position.y);
      uniforms.uTime.value = time;
      const top = toScreen(v.copy(FOOT).setY(1), camera, uniforms.uFoot.value).y;
      uniforms.uUnit.value = top - toScreen(FOOT, camera, uniforms.uFoot.value).y;
      pass.render(renderer, target);
    },
    dispose() {
      for (const part of [pass, target, ...Object.values(textures)]) part.dispose();
    },
  };
}
