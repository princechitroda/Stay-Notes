import * as THREE from 'three';

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/** A shader drawn over a whole render target (or the canvas, when target is null). */
export function createPass({ fragmentShader, uniforms, defines = {}, toCanvas = false, additive = false }) {
  // A single oversized triangle: no diagonal seam.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `#include <common>\n${fragmentShader}`,
    depthTest: false,
    depthWrite: false,
    toneMapped: toCanvas,
    ...(additive && { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return {
    uniforms,
    material,
    /** Start building the shader without waiting for it. */
    compile(renderer, target) {
      renderer.setRenderTarget(target);
      return renderer.compileAsync(scene, camera);
    },
    render(renderer, target) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

export const createTarget = (options = {}) =>
  new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
