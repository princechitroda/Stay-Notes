import * as THREE from 'three';
import { MARK } from './mark.js';

// Everything printed: the monogram, wordmark, marble and foil that labels and the box share.
export const FONT = { tagline: 'Belleza, Georgia, serif', sans: 'Jost, Montserrat, sans-serif' };
export const loadPrintFonts = () => Promise.all(['400 40px Belleza', '400 40px Jost', '500 40px Jost'].map((font) => document.fonts.load(font)));

// The same artwork is painted twice: once in colour, once as a finish map (green: roughness, blue: metalness).
export const COLOUR = { paper: '#F7F5F0', ink: '#14100C', band: '#0B0908', foil: '#D4A14A', onBand: '#EFE7DC', vein: 'rgba(214,190,150,0.34)' };
export const FINISH = { paper: 'rgb(0,150,0)', ink: 'rgb(0,120,0)', band: 'rgb(0,95,0)', foil: 'rgb(0,80,255)', onBand: 'rgb(0,120,0)', vein: 'rgb(0,90,40)' };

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

export function text(g, string, x, y, size, { font = FONT.sans, weight = 400, track = 0, gap = 0, bold = 0, max = Infinity } = {}) {
  const set = (px) => {
    g.font = `${weight} ${px}px ${font}`;
    g.letterSpacing = `${px * track}px`;
    g.wordSpacing = `${px * gap}px`;
  };
  set(size);
  const width = g.measureText(string).width;
  if (width > max) set((size * max) / width);
  g.textAlign = 'center';
  // Tracking adds a trailing gap: shift by half of it to stay centred.
  g.fillText(string, x + (size * track) / 2, y);
  if (bold) {
    g.strokeStyle = g.fillStyle;
    g.lineWidth = size * bold;
    g.strokeText(string, x + (size * track) / 2, y);
  }
  g.letterSpacing = g.wordSpacing = '0px';
}

/** Draw one part of the mark, centred on x, `height` tall, with its top edge at y. */
const draw = (part) => {
  const outline = new Path2D(part.path);
  return (g, x, y, height) => {
    const k = height / part.height;
    g.save();
    g.translate(x - part.centre * k, y - part.top * k);
    g.scale(k, k);
    g.fill(outline, 'evenodd');
    g.restore();
  };
};
export const monogram = draw(MARK.monogram);
export const wordmark = draw(MARK.wordmark);

/** Monogram and wordmark together, spaced as on the label. */
export function lockup(g, x, y, height) {
  const k = height / (MARK.wordmark.top + MARK.wordmark.height - MARK.monogram.top);
  monogram(g, x + (MARK.monogram.centre - 520) * k, y, MARK.monogram.height * k);
  wordmark(g, x, y + (MARK.wordmark.top - MARK.monogram.top) * k, MARK.wordmark.height * k);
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
