import { NOISE } from '../lib/glsl.js';
import { worldSource } from './worlds.js';

// One backdrop per act; the first act has one per kind of perfume name, in worlds.js. Colours are chosen as they should appear on screen; unmap() then cancels the
// renderer's Neutral tone mapping, so the page and the canvas agree on every flat colour.
const COMMON = /* glsl */ `
varying vec2 vUv;
uniform float uTime, uAspect, uRows, uPortrait;
uniform vec3 uBase;
uniform float uWeight;   // how much of this act is showing
uniform vec3 uOrb;      // centre and radius, in units of screen height
uniform vec2 uSubject;  // middle of the bottle, same units
uniform vec2 uPointer;
uniform vec3 uAir;       // light caught by the air, from the perfume's theme
uniform float uDawn;     // 0 before sunrise, 1 once the opening has played
${NOISE}

mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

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
`;

const ACT = {
  stone: /* glsl */ `
// ---- Act 2: backlight through smoke-dark air, and a shaft of light from the top left
vec3 stone(vec2 p) {
  float air = fbm(vec3(p * vec2(2.6, 1.8) + vec2(uTime * 0.02, -uTime * 0.035), uTime * 0.03));
  vec2 to = p - uSubject;
  vec3 col = uBase + uAir * 1.15 * exp(-dot(to, to) * 7.0) * (0.55 + 0.8 * air);
  vec2 lamp = vec2(uSubject.x - 0.95, 1.22);
  vec2 aim = normalize(uSubject - vec2(0.0, 0.12) - lamp);
  vec2 rel = p - lamp;
  float along = dot(rel, aim);
  float across = abs(dot(rel, vec2(-aim.y, aim.x)));
  float cone = 0.035 + along * 0.17;
  float shaft = exp(-pow(across / cone, 2.0) * 1.7) * smoothstep(0.0, 0.25, along) * exp(-along * 0.75);
  return col + mix(uAir, vec3(dot(uAir, vec3(0.3333))), 0.3) * 0.8 * shaft * (0.45 + 1.1 * air);
}
`,
};

const finish = (code, call) => /* glsl */ `${COMMON}${code}
void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  vec3 col = ${call}(p);
  // Dither in proportion to brightness: enough to break up bands, too little to speckle the darks.
  col *= 1.0 + (hash13(vec3(gl_FragCoord.xy, 1.0)) - 0.5) * 0.025;
  gl_FragColor = vec4(unmap(col), 1.0) * uWeight;
}
`;
/** The backdrop of one act. Acts are separate shaders, so the first can show before the others are built. */
export const sceneryFragment = (act) => finish(ACT[act], act);
/** The first act's backdrop for one kind of perfume name. */
export const worldFragment = (scene) => finish(worldSource(scene), 'world');
