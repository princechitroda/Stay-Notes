import { NOISE } from '../lib/glsl.js';

// One backdrop per act. Colours are chosen as they should appear on screen; unmap() then cancels the
// renderer's Neutral tone mapping, so the page and the canvas agree on every flat colour.
const COMMON = /* glsl */ `
varying vec2 vUv;
uniform float uTime, uAspect, uRows, uPortrait;
uniform vec3 uBase;
uniform float uWeight;   // how much of this act is showing
uniform vec3 uOrb;      // centre and radius, in units of screen height
uniform vec2 uSubject;  // middle of the bottle, same units
uniform vec2 uPointer;
uniform vec3 uAccent;    // rim light colour, tinted by the chosen note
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
  halo: /* glsl */ `
// ---- Act 1: a low sun of amber light behind the bottles
vec3 halo(vec2 p) {
  float haze = fbm(vec3(p * 2.4, uTime * 0.05));
  float d = length(p - uOrb.xy) / uOrb.z + (haze - 0.5) * 0.035;
  vec3 disc = mix(vec3(0.97, 0.60, 0.27), vec3(0.72, 0.25, 0.055), smoothstep(0.1, 1.0, d));
  disc *= 0.86 + 0.28 * haze;
  disc *= mix(0.12, 1.0, uDawn);
  float spill = uDawn * exp(-max(d - 0.96, 0.0) * 2.7);
  vec3 col = uBase + vec3(0.30, 0.088, 0.016) * spill * (0.75 + 0.5 * haze);
  return mix(col, disc, 1.0 - smoothstep(0.94, 1.045, d));
}
`,
  stone: /* glsl */ `
// ---- Act 2: backlight through smoke-dark air, and a shaft of light from the top left
vec3 stone(vec2 p) {
  float air = fbm(vec3(p * vec2(2.6, 1.8) + vec2(uTime * 0.02, -uTime * 0.035), uTime * 0.03));
  vec2 to = p - uSubject;
  vec3 col = uBase + vec3(0.36, 0.125, 0.026) * exp(-dot(to, to) * 7.0) * (0.55 + 0.8 * air);
  vec2 lamp = vec2(uSubject.x - 0.95, 1.22);
  vec2 aim = normalize(uSubject - vec2(0.0, 0.12) - lamp);
  vec2 rel = p - lamp;
  float along = dot(rel, aim);
  float across = abs(dot(rel, vec2(-aim.y, aim.x)));
  float cone = 0.035 + along * 0.17;
  float shaft = exp(-pow(across / cone, 2.0) * 1.7) * smoothstep(0.0, 0.25, along) * exp(-along * 0.75);
  return col + vec3(0.24, 0.125, 0.05) * shaft * (0.45 + 1.1 * air);
}
`,
  flora: /* glsl */ `
// ---- Act 3: backlit silk
float gnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define G(o) dot(vec2(hash13(vec3(i + o, 3.1)), hash13(vec3(i + o, 9.7))) * 2.0 - 1.0, f - o)
  return mix(mix(G(vec2(0, 0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1, 1)), u.x), u.y);
}
float drape(vec2 p) { return gnoise(p) + 0.42 * gnoise(p * 2.03 + 7.0) + 0.14 * gnoise(p * 4.1 + 19.0); }

vec3 spectrum(float x) { return clamp(abs(mod(x * 5.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }

vec3 prism(vec2 p) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 c = vec2(uAspect * (0.12 + 0.42 * k), 0.92 - 0.38 * mod(k, 2.0)) + 0.05 * vec2(sin(uTime * 0.11 + k * 2.0), cos(uTime * 0.09 + k)) + uPointer * 0.02 * (k + 1.0);
    vec2 rel = p - c;
    float x = (length(rel) - 0.26 - 0.1 * k) / 0.1;
    float window = smoothstep(0.0, 0.5, x) * smoothstep(1.0, 0.5, x);
    float sweep = pow(0.5 + 0.5 * cos(atan(rel.y, rel.x) + 1.1 + k * 1.9), 5.0);
    sum += spectrum(x) * window * sweep;
    // Out-of-focus glints with a coloured rim.
    vec2 b = vec2(uAspect * fract(0.19 + 0.37 * k), 0.2 + 0.27 * k) + 0.03 * vec2(cos(uTime * 0.13 + k), sin(uTime * 0.1 + k * 3.0));
    float r = length(p - b) / (0.055 + 0.02 * k);
    sum += (0.35 + 0.65 * spectrum(r * 0.9)) * (1.0 - smoothstep(0.8, 1.05, r)) * (0.25 + 0.75 * r * r) * 0.55;
  }
  return sum;
}

vec3 flora(vec2 p) {
  float t = uTime * 0.045;
  vec2 q = turn(0.62) * (p - vec2(0.5 * uAspect, 0.5)) * vec2(0.8, 1.5) + uPointer * 0.03;
  vec2 warp = vec2(drape(q * 0.9 + vec2(t, -t * 0.6)), drape(q * 0.9 + vec2(5.2 - t * 0.7, 1.3 + t)));
  float fold = drape(q * vec2(0.55, 1.25) + warp * 1.05 + vec2(0.0, t * 0.8));
  float cloth = sin(fold * 7.5 + warp.x * 2.4);
  vec2 slope = vec2(dFdx(cloth), dFdy(cloth)) * uRows;
  vec3 n = normalize(vec3(-slope * 0.075, 1.0));
  float lit = dot(n, normalize(vec3(-0.45, 0.62, 0.64)));
  float satin = pow(saturate(dot(n, normalize(vec3(-0.28, 0.42, 1.0)))), 14.0);
  float glint = pow(saturate(dot(n, normalize(vec3(0.5, 0.18, 1.0)))), 48.0);
  vec3 col = mix(vec3(0.45, 0.225, 0.235), vec3(0.80, 0.50, 0.49), smoothstep(-0.25, 0.75, lit));
  // Thin crests let the backlight through.
  col = mix(col, vec3(0.93, 0.74, 0.69), 0.55 * smoothstep(0.1, 1.0, cloth) + 0.05);
  col += vec3(0.30, 0.22, 0.20) * satin * 0.62 + vec3(0.25, 0.2, 0.19) * glint * 0.5;
  // Open light towards the upper right, where the title sits.
  col = mix(col, vec3(0.90, 0.72, 0.68), 0.34 * smoothstep(0.15, 1.1, p.x / uAspect));
  return col + prism(p) * vec3(0.15, 0.13, 0.15);
}
`,
  ritual: /* glsl */ `
// ---- Act 4: an espresso studio sweep
vec3 ritual(vec2 p) {
  vec2 to = (p - uSubject - vec2(0.0, 0.06)) * vec2(0.8, 1.0);
  float pool = exp(-dot(to, to) * 3.4);
  float air = fbm(vec3(p * 1.6, uTime * 0.03));
  return uBase * 0.55 + (vec3(0.022, 0.012, 0.007) + uAccent * 0.085) * pool * (0.8 + 0.4 * air);
}
`,
  collection: /* glsl */ `
// ---- Act 5: afternoon light through leaves
float frond(vec2 p, float soft) {
  p.y += p.x * p.x * 0.3;
  float y = abs(p.y);
  float pitch = 0.088;
  float along = (p.x - y * 0.85) / pitch + (p.y < 0.0 ? 0.5 : 0.0);
  float s = (floor(along) + 0.5) * pitch;
  float reach = 0.4 * pow(saturate(s), 0.45) * sqrt(saturate(1.04 - s));
  float taper = saturate(1.0 - y / max(reach, 1e-3));
  float leaf = 1.0 - smoothstep(-soft, soft, abs(fract(along) - 0.5) * pitch - 0.036 * pow(taper, 0.6));
  leaf *= smoothstep(0.0, 0.12, taper) * step(0.0, s) * step(s, 1.04);
  float stem = (1.0 - smoothstep(0.003, 0.004 + soft, y)) * step(0.0, p.x) * step(p.x, 1.0);
  return max(leaf, stem);
}

vec3 sun(vec2 p) {
  float sway = sin(uTime * 0.35) * 0.018 + sin(uTime * 0.83 + 1.0) * 0.007;
  float shade = 1.0;
  vec2 corner = vec2(0.0, 1.0);
  shade *= 1.0 - 0.85 * frond(turn(-0.62 + sway) * (p - corner - vec2(-0.12, 0.10)) / 0.95, 0.011);
  shade *= 1.0 - 0.7 * frond(turn(-1.02 + sway * 1.4) * (p - corner - vec2(0.22, 0.12)) / 0.8, 0.017);
  shade *= 1.0 - 0.6 * frond(turn(-0.42 - sway) * (p - corner - vec2(uAspect * 0.42, 0.16)) / 1.15, 0.026);
  shade *= 1.0 - 0.45 * frond(turn(-2.6 + sway) * (p - vec2(uAspect + 0.1, 0.72)) / 0.95, 0.034);
  // Shafts of window light at the same slant.
  float slant = dot(p, normalize(vec2(0.55, 0.84)));
  float shaft = 0.5 + 0.5 * sin(slant * 5.0 + 0.6 + sway * 6.0);
  float amount = mix(1.0, smoothstep(0.55, 0.74, p.y), uPortrait);
  vec3 col = mix(uBase, uBase * vec3(0.80, 0.755, 0.69), (1.0 - shade) * 0.78 * amount);
  return col * mix(1.0, 0.965 + 0.05 * shaft, amount);
}
`,
};

const CALL = { halo: 'halo', stone: 'stone', flora: 'flora', ritual: 'ritual', collection: 'sun' };

/** The backdrop of one act. Acts are separate shaders, so the first can show before the others are built. */
export const sceneryFragment = (act) => /* glsl */ `${COMMON}${ACT[act]}
void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  vec3 col = ${CALL[act]}(p);
  // Dither in proportion to brightness: enough to break up bands, too little to speckle the darks.
  col *= 1.0 + (hash13(vec3(gl_FragCoord.xy, 1.0)) - 0.5) * 0.025;
  gl_FragColor = vec4(unmap(col), 1.0) * uWeight;
}
`;
