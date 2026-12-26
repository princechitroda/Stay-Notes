// Shared shader helpers, and one way to extend three's own physical material.
export const NOISE = /* glsl */ `
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < FBM_OCTAVES; i++) { sum += amp * vnoise(p); p = p * 2.03 + 17.0; amp *= 0.5; }
  return sum;
}
`;

// Bends the normal by the slope of `relief(p)`, which the material defines in object space. The sampling
// distance follows the pixel size, so detail softens with distance instead of sparkling.
export const RELIEF = /* glsl */ `
uniform mat3 normalMatrix;
vec3 reliefNormal(vec3 n, vec3 p, float strength) {
  float e = max(0.004, length(fwidth(p)) * 0.7);
  float h = relief(p);
  vec3 slope = vec3(relief(p + vec3(e, 0, 0)), relief(p + vec3(0, e, 0)), relief(p + vec3(0, 0, e))) - h;
  vec3 g = normalMatrix * (slope / e) * strength;
  return normalize(n - (g - dot(g, n) * n));
}
`;

// Reads the baked studio in a world direction.
export const STUDIO = /* glsl */ `
vec3 studioLight(vec3 dir, float rough) {
  #ifdef ENVMAP_TYPE_PMREM
    return textureLod(envMap, envMapRotation * dir, roughnessToMip(rough)).rgb * envMapIntensity;
  #else
    return vec3(0.0);
  #endif
}
`;

// Ends an additive shader. Drawn straight to the canvas (DIRECT), light is being added to already encoded
// pixels, so encoding it again would make it far too bright.
export const ADD_LIGHT = /* glsl */ `
#ifdef DIRECT
  gl_FragColor.rgb *= 1.1;
#else
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
`;

/**
 * Add code to a built-in material. `after` maps a shader chunk name to code placed after it.
 * Every patched shader gets vObj: the position in the object's own space.
 */
export function extend(material, { key, uniforms = {}, defines, pars = '', after = {}, vertexPars = '', vertex = '' }) {
  if (defines) material.defines = { ...material.defines, ...defines };
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;\n${vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj = position;\n${vertex}`);
    let frag = shader.fragmentShader.replace(
      '#include <clipping_planes_pars_fragment>',
      `#include <clipping_planes_pars_fragment>\nvarying vec3 vObj;\n${pars}`,
    );
    for (const [chunk, code] of Object.entries(after)) {
      const tag = `#include <${chunk}>`;
      if (!frag.includes(tag)) throw new Error(`Shader chunk not found: ${chunk}`);
      frag = frag.replace(tag, `${tag}\n${code}`);
    }
    shader.fragmentShader = frag;
  };
  return material;
}
