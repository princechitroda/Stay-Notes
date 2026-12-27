// Act 1: one painted world per kind of perfume name. Each defines `vec3 world(vec2 p)`, in units of screen height,
// from the five colours of its theme. The low sun stands behind the bottles in nearly all of them, so the frame
// holds together while the world around it changes.
const LIGHT = /* glsl */ `
uniform vec3 uCore, uEdge, uSpill, uDetail;
uniform float uHorizon, uVariant;

vec3 orb(vec2 p, vec3 col, float haze) {
  float d = length(p - uOrb.xy) / uOrb.z + (haze - 0.5) * 0.035;
  vec3 disc = mix(uCore, uEdge, smoothstep(0.1, 1.0, d)) * (0.86 + 0.28 * haze) * mix(0.12, 1.0, uDawn);
  col += uSpill * uDawn * exp(-max(d - 0.96, 0.0) * 2.7) * (0.75 + 0.5 * haze);
  return mix(col, disc, 1.0 - smoothstep(0.94, 1.045, d));
}
float haze(vec2 p) { return fbm(vec3(p * 2.4, uTime * 0.05)); }
/** Light falling on a surface behind the bottles. */
float pool(vec2 p, float tight) { vec2 to = (p - uSubject) * vec2(0.8, 1.0); return uDawn * exp(-dot(to, to) * tight); }
float ridge(float n) { return 1.0 - abs(2.0 * n - 1.0); }
`;

const CLOTH = /* glsl */ `
float gnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define G(o) dot(vec2(hash13(vec3(i + o, 3.1)), hash13(vec3(i + o, 9.7))) * 2.0 - 1.0, f - o)
  return mix(mix(G(vec2(0, 0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1, 1)), u.x), u.y);
}
vec3 folds(float cloth, float depth) {
  return normalize(vec3(-vec2(dFdx(cloth), dFdy(cloth)) * uRows * depth, 1.0));
}
`;

const WORLD = {
  sun: /* glsl */ `
vec3 world(vec2 p) {
  vec2 r = p - uOrb.xy;
  float d = length(r) / uOrb.z;
  vec2 a = r / max(length(r), 1e-3);
  float rays = vnoise(vec3(a * 5.0, uTime * 0.06)) * 0.6 + vnoise(vec3(a * 13.0, 4.0 - uTime * 0.05)) * 0.4;
  rays = smoothstep(0.42, 0.85, rays) * exp(-max(d - 1.0, 0.0) * 0.85) * uDawn;
  return orb(p, uBase + uDetail * rays * 0.5, haze(p));
}
`,
  // Water (0), sand (1) or a shore with both (2): ridges standing one behind another, lit along the crest by the sun.
  ridges: /* glsl */ `
vec3 world(vec2 p) {
  float h = haze(p);
  vec3 col = orb(p, mix(uBase * 1.9, uBase, smoothstep(0.3, 1.0, p.y)), h);
  for (int i = 0; i < 5; i++) {
    float k = float(i) / 4.0, n = float(i);
    float top = uHorizon + mix(0.25, 0.015, k);
    bool shore = uVariant > 1.5;
    bool sand = shore ? i > 2 : uVariant > 0.5;
    float crest;
    if (sand && shore) {
      crest = uHorizon + (i == 3 ? 0.125 : 0.05) + 0.022 * sin(p.x * (2.2 + n) + n * 2.0 + 0.12 * sin(uTime * 0.35)) + 0.012 * vnoise(vec3(p.x * 6.0, n, uTime * 0.12));
    } else if (sand) {
      float x = p.x * mix(0.85, 1.5, k) + n * 5.3 + uTime * 0.004 * n;
      float dune = ridge(vnoise(vec3(x, n * 3.0, 1.0)));
      crest = top + 0.15 * dune * dune - 0.03;
    } else {
      float x = p.x * mix(3.4, 6.0, k) + n * 2.1 + uTime * mix(0.22, 0.4, k) * (mod(n, 2.0) < 0.5 ? 1.0 : -1.0);
      crest = top + mix(0.034, 0.024, k) * (sin(x) + 0.45 * sin(x * 1.9 + n) + 0.7 * vnoise(vec3(x * 0.7, uTime * 0.1, n)));
    }
    if (p.y > crest + 0.004) continue;
    float below = max(crest - p.y, 0.0);
    float near = exp(-abs(p.x - uOrb.x) * 1.7);
    vec3 face = mix(uDetail * 0.62, uDetail * 0.2 + uBase, k) * (0.62 + 0.6 * h);
    if (sand) {
      if (shore) face = mix(uEdge, uCore, 0.45) * mix(0.42, 0.26, k) * (0.6 + 0.6 * h);
      // Wind ripples, and a shaded lee side.
      face *= 0.86 + 0.16 * sin((below * 90.0 + vnoise(vec3(p * 9.0, n)) * 5.0));
      face *= mix(1.0, 0.55, smoothstep(0.0, 0.12, below));
      face += uCore * exp(-below * 60.0) * (0.08 + 0.4 * near) * uDawn;
      // Foam left by the last wave.
      if (shore && i == 3) face += vec3(0.5, 0.48, 0.45) * exp(-below * 75.0) * smoothstep(0.25, 0.6, vnoise(vec3(p.x * 26.0, below * 60.0, uTime * 0.2))) * uDawn;
    } else {
      // Light through the thin top of the wave, a bright lip, and glitter towards the sun.
      face += uDetail * exp(-below * 26.0) * 0.45;
      face += mix(uDetail, uCore, 0.35 + 0.65 * near) * exp(-below * 190.0) * (0.16 + 0.75 * near) * uDawn;
      float glint = vnoise(vec3(p.x * 34.0 + n * 7.0, p.y * 210.0, uTime * 0.9)) * vnoise(vec3(p.x * 9.0, p.y * 60.0 + n * 9.0, uTime * 0.4));
      face += uCore * smoothstep(0.36, 0.72, glint) * near * near * near * 1.1 * uDawn;
    }
    col = mix(col, face, smoothstep(-0.0035, 0.0, crest - p.y));
  }
  return col;
}
`,
  water: /* glsl */ `
float web(vec2 q, float t) {
  q += 0.7 * vec2(vnoise(vec3(q * 0.9, t)), vnoise(vec3(q * 0.9 + 9.0, t)));
  return pow(ridge(vnoise(vec3(q * 1.5, t * 1.2))), 5.0) + 0.7 * pow(ridge(vnoise(vec3(q * 2.4 + 5.0, t * 1.4 + 3.0))), 6.0);
}
vec3 world(vec2 p) {
  float h = haze(p);
  vec3 col = uBase + uSpill * 0.38 * smoothstep(0.1, 1.05, p.y);
  float slant = p.x + (1.0 - p.y) * 0.32;
  float shaft = vnoise(vec3(slant * 5.0, uTime * 0.09, 2.0)) * vnoise(vec3(slant * 11.0, uTime * 0.07, 7.0));
  col += uDetail * smoothstep(0.2, 0.75, shaft) * smoothstep(0.1, 1.0, p.y) * 0.2 * uDawn;
  col = orb(p, col, h);
  float light = web(p * vec2(4.2, 5.6), uTime * 0.14);
  return col + uDetail * light * (0.05 + 0.22 * pool(p, 1.6) + 0.10 * smoothstep(0.75, 1.0, p.y));
}
`,
  // Rings spreading from the sun, like a sound across water.
  echo: /* glsl */ `
vec3 world(vec2 p) {
  float h = haze(p);
  float d = length(p - uOrb.xy) / uOrb.z;
  float bend = d + 0.05 * (vnoise(vec3(p * 3.0, uTime * 0.12)) - 0.5);
  float ring = pow(0.5 + 0.5 * sin(bend * 17.0 - uTime * 0.7), 16.0);
  vec3 col = uBase + uSpill * 0.35 * smoothstep(1.0, 0.1, p.y);
  col += uDetail * ring * exp(-max(d - 1.0, 0.0) * 1.15) * (0.3 + 0.7 * h) * 0.6 * uDawn * step(1.0, d);
  col = orb(p, col, h);
  return col + uDetail * ring * 0.10 * step(d, 1.0) * uDawn;
}
`,
  frost: /* glsl */ `
// Distance to the nearest crack between random cells.
float crack(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y);
    vec2 r = o + vec2(hash13(vec3(i + o, 1.7)), hash13(vec3(i + o, 5.3))) - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return sqrt(b) - sqrt(a);
}
vec3 world(vec2 p) {
  float h = haze(p);
  vec3 col = orb(p, uBase + uSpill * 0.3 * smoothstep(0.0, 1.0, p.y), h);
  float side = min(min(p.x, uAspect - p.x) * mix(0.9, 1.6, uPortrait), min(1.0 - p.y, 0.75));
  float grown = 1.0 - smoothstep(0.02, 0.36, side + (fbm(vec3(p * 5.0, 1.0)) - 0.5) * 0.35);
  vec2 q = p + 0.05 * vec2(vnoise(vec3(p * 9.0, 2.0)), vnoise(vec3(p * 9.0, 8.0)));
  float ice = 1.0 - smoothstep(0.0, 0.09, crack(q * vec2(9.0, 6.0)));
  ice += 0.6 * (1.0 - smoothstep(0.0, 0.12, crack(turn(0.7) * q * vec2(26.0, 13.0))));
  vec2 cell = p * 46.0;
  float seed = hash13(vec3(floor(cell), 3.0));
  float glint = step(0.86, seed) * exp(-dot(fract(cell) - 0.5, fract(cell) - 0.5) * 60.0) * (0.55 + 0.45 * sin(uTime + seed * 90.0));
  return col + uDetail * grown * (0.05 + 0.17 * ice + 0.5 * glint);
}
`,
  cloth: /* glsl */ `
float drape(vec2 p) { return gnoise(p) + 0.42 * gnoise(p * 2.03 + 7.0) + 0.14 * gnoise(p * 4.1 + 19.0); }
vec3 world(vec2 p) {
  float t = uTime * 0.045;
  vec2 q = turn(0.62) * (p - vec2(0.5 * uAspect, 0.5)) * vec2(0.8, 1.5) + uPointer * 0.03;
  q += 0.22 * vec2(gnoise(q * 0.9 + t), gnoise(q * 0.9 + 5.0 - t));
  float cloth = drape(q * vec2(0.9, 1.7) + vec2(t * 0.5, -t));
  vec3 n = folds(cloth, 0.12);
  float lit = dot(n, normalize(vec3(-0.45, 0.62, 0.64)));
  float satin = pow(saturate(dot(n, normalize(vec3(-0.28, 0.42, 1.0)))), 16.0);
  float glint = pow(saturate(dot(n, normalize(vec3(0.5, 0.18, 1.0)))), 48.0);
  float lamp = 0.42 + 0.75 * pool(p, 1.5);
  vec3 col = mix(uEdge, uCore, smoothstep(0.1, 1.0, lit)) + uDetail * (satin * 0.13 + glint * 0.10);
  return col * lamp * mix(0.2, 1.0, uDawn) + uSpill * pool(p, 5.0) * 0.55;
}
`,
  // A polished plank: growth rings bent round two knots, with fine pores along the grain.
  wood: /* glsl */ `
vec3 world(vec2 p) {
  vec2 q = p - vec2(0.5 * uAspect, 0.0);
  float bend = 0.0;
  for (int i = 0; i < 2; i++) {
    vec2 k = (q - vec2(i == 0 ? -0.62 : 0.74, i == 0 ? 0.80 : 0.42)) * vec2(1.0, 2.4);
    bend += 0.24 * exp(-dot(k, k) * 9.0) * (i == 0 ? 1.0 : -1.0);
  }
  float y = q.y + bend + 0.13 * (vnoise(vec3(q.x * 1.1, q.y * 2.0, 3.0)) - 0.5);
  float ring = fract(y * 11.0 + 0.7 * vnoise(vec3(q.x * 0.8, q.y * 7.0, 1.0)));
  float band = smoothstep(0.0, 0.75, ring) * (1.0 - smoothstep(0.88, 1.0, ring));
  float pore = vnoise(vec3(q.x * 5.0, y * 150.0, 4.0));
  vec3 grain = mix(uBase, uDetail, 0.12 + 0.55 * band) * (0.55 + 0.36 * pore);
  float gloss = pow(saturate(1.0 - abs(p.y - 0.94 + 0.05 * p.x) * 4.0), 3.0);
  return grain * (0.32 + 1.5 * pool(p, 2.2)) * mix(0.15, 1.0, uDawn) + uSpill * (pool(p, 4.0) * 0.75 + gloss * 0.10);
}
`,
  weave: /* glsl */ `
vec3 world(vec2 p) {
  vec2 c = p - vec2(0.5 * uAspect, 0.5);
  float drop = gnoise(vec2(c.x * 1.5 + c.y * 0.5, c.y * 0.35 + uTime * 0.012));
  vec3 n = folds(drop, 0.11);
  vec2 q = (c + n.xy * 0.015) / 0.062;
  float col = floor(q.x), across = fract(q.x);
  float leg = mod(col, 2.0) < 0.5 ? across : 1.0 - across;
  float twill = abs(fract(q.y * 2.0 + leg * 1.5) * 2.0 - 1.0);
  float thread = smoothstep(0.28, 0.72, twill) * (0.75 + 0.25 * sin(across * PI));
  // A fine chalk stripe, one in every six columns.
  float stripe = (1.0 - smoothstep(0.02, 0.07, abs(across - 0.5))) * step(mod(col + 3.0, 6.0), 0.5);
  float lit = 0.62 + 0.75 * dot(n, normalize(vec3(-0.6, 0.35, 0.7)));
  vec3 cloth = mix(uBase, uDetail * 0.55, thread * 0.75) + uCore * stripe * 0.16;
  return cloth * lit * (0.34 + 1.15 * pool(p, 1.7)) * mix(0.15, 1.0, uDawn) + uSpill * pool(p, 4.5) * 0.6;
}
`,
  // Lights out of focus: a city (0), sun through an orchard (1) or a stage (2).
  bokeh: /* glsl */ `
vec3 world(vec2 p) {
  float h = haze(p);
  vec3 col = uBase * (1.0 + 0.8 * h);
  if (uVariant > 1.5) {
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1.0 : 1.0;
      vec2 lamp = vec2(uSubject.x + s * 0.72, 1.12);
      vec2 aim = normalize(uSubject - vec2(s * 0.16 * sin(uTime * 0.2), 0.1) - lamp);
      vec2 r = p - lamp;
      float along = dot(r, aim), off = abs(dot(r, vec2(-aim.y, aim.x)));
      float beam = exp(-pow(off / (0.02 + along * 0.15), 2.0) * 1.6) * smoothstep(0.0, 0.2, along) * exp(-along * 0.7);
      col += (i == 0 ? uDetail : uCore) * beam * 0.45 * (0.5 + h) * uDawn;
    }
  }
  float soft = uVariant > 0.5 && uVariant < 1.5 ? 0.45 : 0.10;
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    vec2 g = p * mix(2.6, 6.4, n * 0.5) + vec2(n * 3.7 + 0.4, n * 1.9 - uTime * 0.02 * (n + 1.0));
    vec2 id = floor(g);
    float a = hash13(vec3(id, n + 1.0)), b = hash13(vec3(id, n + 11.0)), c = hash13(vec3(id, n + 21.0));
    float r = 0.13 + 0.17 * a;
    float d = length(fract(g) - 0.5 - (vec2(b, c) - 0.5) * 0.38) / r;
    float disc = (1.0 - smoothstep(1.0 - soft, 1.0 + soft * 0.3, d)) * (0.45 + 0.55 * d * d * step(soft, 0.2));
    vec3 hue = b < 0.4 ? uDetail : b < 0.72 ? uEdge : uCore;
    col += hue * disc * step(0.42, c) * (0.55 + 0.45 * sin(uTime * 0.45 + a * 40.0)) * mix(0.17, 0.26, n * 0.5) * uDawn;
  }
  return orb(p, col, h);
}
`,
  aura: /* glsl */ `
vec3 world(vec2 p) {
  float h = haze(p);
  vec3 col = orb(p, uBase, h);
  vec2 to = (p - uOrb.xy) / uOrb.z;
  float d = length(to * vec2(1.0, 0.92));
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    float wave = fbm(vec3(to * 1.1 + n * 4.0, uTime * 0.07)) - 0.47;
    float off = d - (1.12 + n * 0.21 + wave * 0.85);
    // Each veil has a sharp inner edge and fades outwards.
    float veil = off > 0.0 ? exp(-off * 7.0) : exp(off * 70.0);
    col += mix(uDetail, uCore, 0.28 * n) * veil * (0.36 - 0.06 * n) * uDawn;
  }
  return col;
}
`,
  // Mist lying across the scene (0) or steam rising through it (1).
  veil: /* glsl */ `
vec3 world(vec2 p) {
  float h = haze(p);
  vec3 col = orb(p, uBase + uSpill * 0.22 * smoothstep(0.9, 0.1, p.y), h);
  bool up = uVariant > 0.5;
  vec2 q = up ? p * vec2(3.6, 1.1) - vec2(0.0, uTime * 0.10) : p * vec2(1.1, 3.0) + vec2(uTime * 0.035, 0.0);
  q += (up ? vec2(1.3, 0.3) : vec2(0.4, 0.9)) * (vec2(vnoise(vec3(p * 2.6 - vec2(0.0, uTime * 0.07), 2.0)), vnoise(vec3(p * 2.2, uTime * 0.06))) - 0.5);
  float body = fbm(vec3(q, uTime * 0.03));
  float wisp = pow(ridge(vnoise(vec3(q * 1.3 + 7.0, uTime * 0.04))), up ? 5.0 : 3.0);
  float amount = up
    ? (0.75 * wisp * smoothstep(0.3, 0.7, body) + 0.25 * body) * smoothstep(uHorizon - 0.05, uHorizon + 0.2, p.y) * smoothstep(1.05, 0.55, p.y)
    : (0.45 * wisp + 0.9 * smoothstep(0.3, 0.75, body)) * smoothstep(0.95, 0.35, p.y);
  float lit = 0.18 + 0.82 * pool(p, 1.3);
  return mix(col, uDetail * lit, saturate(amount * (up ? 0.95 : 0.72)) * mix(0.2, 1.0, uDawn));
}
`,
  // Glowing cracks in smoke. They breathe slowly and never flash.
  bolt: /* glsl */ `
vec3 world(vec2 p) {
  float air = fbm(vec3(p * 2.2 + vec2(uTime * 0.02, -uTime * 0.05), uTime * 0.04));
  vec3 col = uBase + uSpill * 0.6 * smoothstep(0.42, 0.8, air) * smoothstep(0.0, 0.8, p.y);
  for (int i = 0; i < 4; i++) {
    float n = float(i), s = n < 1.5 ? -1.0 : 1.0, m = mod(n, 2.0);
    float y = p.y;
    float x = uOrb.x + s * (uOrb.z * 0.62 + m * 0.42 * uAspect * 0.5) + s * (y - 0.6) * (0.35 - 0.5 * m);
    x += 0.30 * (vnoise(vec3(y * 4.0, n * 5.0, 1.0)) - 0.5) + 0.10 * (vnoise(vec3(y * 15.0, n * 5.0, 2.0)) - 0.5) + 0.03 * (vnoise(vec3(y * 48.0, n, 3.0)) - 0.5);
    float off = abs(p.x - x);
    float reach = smoothstep(uHorizon, uHorizon + 0.3, y) * (0.35 + 0.65 * vnoise(vec3(y * 5.0, n, 6.0)));
    float power = (0.7 + 0.3 * sin(uTime * 0.6 + n * 1.9)) * reach * uDawn * mix(1.0, 0.6, m);
    col += (uDetail * exp(-off * 26.0) * 0.32 + uDetail * exp(-off * 260.0) * 0.8 + uCore * exp(-off * 700.0) * 0.5) * power;
  }
  return orb(p, col, haze(p));
}
`,
  // Syrup running down from the top of the frame.
  drip: /* glsl */ `
float melt(float a, float b, float k) { float h = saturate(0.5 + 0.5 * (b - a) / k); return mix(b, a, h) - k * h * (1.0 - h); }
vec3 world(vec2 p) {
  vec3 col = orb(p, uBase, haze(p));
  const float W = 0.115;
  float top = 0.93 + 0.018 * sin(p.x * 7.0 + uTime * 0.1);
  float d = top - p.y;
  float here = floor(p.x / W);
  for (int j = -1; j <= 1; j++) {
    float id = here + float(j);
    float a = hash13(vec3(id, 2.0, 7.0)), b = hash13(vec3(id, 5.0, 3.0));
    float r = W * (0.17 + 0.19 * b);
    float tip = top - 0.06 - 0.40 * a * a - 0.02 * sin(uTime * (0.2 + 0.15 * b) + a * 30.0);
    float x = p.x - (id + 0.5 + 0.25 * (b - 0.5)) * W;
    // A thread that swells into a bead at its tip.
    float neck = r * mix(1.25, 0.62, smoothstep(tip, tip + 0.12, p.y) * smoothstep(top, top - 0.12, p.y));
    d = melt(d, length(vec2(x, min(p.y - tip, 0.0))) - neck, 0.045);
  }
  float body = smoothstep(0.0, 0.05, -d);
  vec3 n = normalize(vec3(-vec2(dFdx(body), dFdy(body)) * uRows * 0.028, 1.0));
  float shine = pow(saturate(dot(n, normalize(vec3(-0.5, 0.45, 0.8)))), 30.0);
  float under = pow(saturate(dot(n, normalize(vec3(0.45, -0.5, 0.55)))), 4.0);
  vec3 syrup = mix(uEdge * 0.42, uEdge * 0.95, body) + uDetail * under * 0.30 + vec3(1.0, 0.86, 0.9) * shine * 0.55;
  return mix(col, syrup * mix(0.2, 1.0, uDawn), smoothstep(0.002, -0.004, d));
}
`,
};
const SEWN = new Set(['cloth', 'weave']);

export const SCENES = Object.keys(WORLD);
export const worldSource = (scene) => `${LIGHT}${SEWN.has(scene) ? CLOTH : ''}${WORLD[scene]}`;
