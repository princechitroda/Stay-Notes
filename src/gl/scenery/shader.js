import { NOISE } from '../lib/glsl.js';

// Both scenes stand in front of photographed sets. unmap() cancels the renderer's Neutral tone mapping, so pictures keep their own.
const COMMON = /* glsl */ `
varying vec2 vUv;
uniform float uTime, uAspect;
uniform float uWeight;   // how much of this picture is showing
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

/** A photographed set. Its floor and distance shift with the camera as real ones would. */
const PLATE = /* glsl */ `
uniform sampler2D uPlate;
uniform vec4 uWindow;   // the picture's left and lower edge, width and height, in scene units
uniform vec2 uFoot;     // where the bottles stand on screen
uniform float uUnit;    // screen heights to one scene unit
uniform vec2 uMoved;    // how far the camera is from where the picture was taken
uniform float uEye, uShade, uPortrait, uDawn;
uniform vec3 uTint;     // a perfume's colour, for the set that all of them share
vec3 plate(vec2 p) {
  vec2 at = (p - uFoot) / uUnit;
  // A floor point's shift grows evenly from none at the bottles to all of it at the horizon; what stands behind is nearer.
  at += uMoved * clamp(at.y / uEye, -2.0, 0.35);
  vec3 col = texture2D(uPlate, (at - uWindow.xy) / uWindow.zw).rgb;
  col *= uTint;
  // Light through moving leaves.
  col *= 1.0 + 0.16 * (vnoise(vec3(at * 0.42 + vec2(uTime * 0.05, 0.0), uTime * 0.13)) - 0.5);
  // The set falls into shade where the copy lies: beside and below the bottles, or only below them on tall screens.
  float below = 1.0 - smoothstep(mix(-1.0, -2.0, uPortrait), mix(-0.25, -0.1, uPortrait), at.y);
  float copy = max(below, smoothstep(0.6, 6.0, abs(at.x)) * (1.0 - uPortrait));
  // Deepened as a longer exposure would be, not greyed: the colours stay full.
  col = pow(col, vec3(1.0 + 0.7 * uShade * copy)) * (1.0 - 0.6 * uShade * copy);
  return col * mix(0.25, 1.0, uDawn);
}
`;

/** Draws one photographed set. */
export const plateFragment = /* glsl */ `${COMMON}${PLATE}
void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  vec3 col = plate(p);
  // Dither in proportion to brightness: enough to break up bands, too little to speckle the darks.
  col *= 1.0 + (hash13(vec3(gl_FragCoord.xy, 1.0)) - 0.5) * 0.025;
  gl_FragColor = vec4(unmap(col), 1.0) * uWeight;
}
`;
