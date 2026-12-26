import * as THREE from 'three';

// Everything printed: the monogram, wordmark, marble and foil that labels and the box share.
export const FONT = { serif: "'Playfair Display', Georgia, serif", sans: 'Montserrat, sans-serif' };
export const loadPrintFonts = () =>
  Promise.all([document.fonts.load('400 40px "Playfair Display"'), document.fonts.load('500 40px Montserrat'), document.fonts.load('400 40px Montserrat')]);

// The same artwork is painted twice: once in colour, once as a finish map (green: roughness, blue: metalness).
export const COLOUR = { paper: '#F7F2E8', ink: '#14100C', band: '#0B0908', foil: '#D4A14A', onBand: '#EFE7DC', vein: 'rgba(214,190,150,0.34)' };
export const FINISH = { paper: 'rgb(0,205,0)', ink: 'rgb(0,120,0)', band: 'rgb(0,95,0)', foil: 'rgb(0,80,255)', onBand: 'rgb(0,120,0)', vein: 'rgb(0,90,40)' };

export function surface(width, height, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  return { canvas, g };
}

export function texture(canvas, { colour = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 16;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function text(g, string, x, y, size, { font = FONT.sans, weight = 400, track = 0, max = Infinity } = {}) {
  const set = (px) => {
    g.font = `${weight} ${px}px ${font}`;
    g.letterSpacing = `${px * track}px`;
  };
  set(size);
  const width = g.measureText(string).width;
  if (width > max) set((size * max) / width);
  g.textAlign = 'center';
  // Tracking adds a trailing gap: shift by half of it to stay centred.
  g.fillText(string, x + (size * track) / 2, y);
  g.letterSpacing = '0px';
}

/** A calligraphic stroke through [x, y, width] knots. */
function ribbon(g, knots) {
  const curve = new THREE.CatmullRomCurve3(knots.map(([x, y, w]) => new THREE.Vector3(x, y, w)), false, 'centripetal');
  const points = curve.getPoints(knots.length * 10);
  const side = (sign) =>
    points.map((p, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const half = (sign * p.z) / 2 / length;
      return [p.x - (b.y - a.y) * half, p.y + (b.x - a.x) * half];
    });
  g.beginPath();
  [...side(1), ...side(-1).reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
}

// Traced by eye from the printed Stay Note label. Units: 370 tall, centred on 0,0.
const S_STROKE = [
  [52, -118, 14], [66, -132, 9], [58, -158, 5], [32, -178, 5], [2, -183, 6], [-30, -174, 12], [-50, -150, 20],
  [-52, -122, 30], [-36, -92, 40], [0, -64, 47], [42, -40, 48], [72, -12, 40], [82, 20, 26], [74, 50, 13],
  [44, 76, 6], [4, 86, 5], [-38, 74, 5], [-68, 44, 5], [-83, 4, 5], [-76, -34, 5], [-56, -62, 6],
];
const CRESCENT = [
  [-50, -66, 5], [-86, -36, 12], [-113, 8, 24], [-117, 58, 31], [-98, 110, 35], [-56, 150, 34], [-4, 168, 25],
  [54, 154, 13], [98, 116, 7], [122, 66, 5], [126, 20, 5], [110, -20, 5], [84, -44, 6],
];
export function monogram(g, x, y, height) {
  g.save();
  g.translate(x, y);
  g.scale(height / 370, height / 370);
  ribbon(g, S_STROKE);
  ribbon(g, CRESCENT);
  g.beginPath();
  g.arc(48, -116, 20, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function wordmark(g, x, y, size) {
  text(g, 'STAY', x, y, size, { font: FONT.serif });
  text(g, 'NOTE', x, y + size * 0.86, size, { font: FONT.serif });
}

/** Fine marble veins inside the current clip. Seeded, so both passes and every load match. */
export function marble(g, x, y, width, height, count, seed = 7) {
  let s = seed;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    let px = x + random() * width;
    let py = y + random() * height;
    let angle = random() * Math.PI * 2;
    const steps = 6 + random() * 12;
    for (let k = 0; k < steps; k++) {
      angle += (random() - 0.5) * 1.5;
      const nx = px + Math.cos(angle) * height * 0.05;
      const ny = py + Math.sin(angle) * height * 0.05;
      g.lineWidth = (0.4 + random() * 1.3) * (1 - k / steps) + 0.3;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(nx, ny);
      g.stroke();
      px = nx;
      py = ny;
    }
  }
}

/** The black lower band below `edge`, a path-drawing function, trimmed with foil. */
export function band(g, ink, { width, height, edge, top, foil, veins }) {
  g.save();
  g.beginPath();
  edge(g);
  g.lineTo(width, height);
  g.lineTo(0, height);
  g.closePath();
  g.fillStyle = ink.band;
  g.fill();
  g.clip();
  g.strokeStyle = ink.vein;
  marble(g, 0, top, width, height - top, veins);
  g.restore();
  g.beginPath();
  edge(g);
  g.strokeStyle = ink.foil;
  g.lineWidth = foil;
  g.stroke();
}

/** Cotton-paper grain, used as a repeating bump map. */
export function paperGrain() {
  const size = 256;
  const { canvas, g } = surface(size, size, 1);
  const image = g.createImageData(size, size);
  let s = 11;
  for (let i = 0; i < image.data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = 150 + (s % 60);
    image.data.set([v, v, v, 255], i);
  }
  g.putImageData(image, 0, 0);
  // Drag the noise a little to suggest fibres.
  g.globalAlpha = 0.35;
  for (let i = 1; i < 4; i++) g.drawImage(canvas, i, i % 2);
  const t = texture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 5);
  return t;
}
