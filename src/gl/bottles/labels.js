import * as THREE from 'three';
import { band, COLOUR, FINISH, FONT, monogram, surface, text, texture, wordmark } from '../lib/print.js';

// Artwork for the two real labels, each laid out in its own units and painted at any resolution.
// `name` is the box [x, y, width, height] that holds the perfume's name, with its type size and baseline.
const LABEL_100 = {
  width: 1024,
  height: 962,
  static(g, ink) {
    g.fillStyle = ink.paper;
    g.fillRect(0, 0, 1024, 962);
    const edge = (c) => {
      c.moveTo(0, 706);
      c.bezierCurveTo(300, 626, 620, 766, 1024, 664);
    };
    band(g, ink, { width: 1024, height: 962, edge, top: 650, foil: 8, veins: 34 });
    g.strokeStyle = ink.foil;
    g.lineWidth = 2.5;
    g.strokeRect(20, 20, 984, 922);
    g.fillStyle = ink.ink;
    monogram(g, 512, 142, 168);
    wordmark(g, 512, 300, 70);
    text(g, 'Crafted to Stay', 512, 590, 42, { font: FONT.serif });
    g.fillStyle = ink.onBand;
    text(g, '100 ML', 212, 878, 30, { track: 0.06 });
    text(g, 'Eau de Parfum', 512, 878, 38, { font: FONT.serif });
    text(g, '3.4 FL OZ', 812, 878, 30, { track: 0.06 });
  },
  name: { box: [112, 400, 800, 150], size: 100, baseline: 500, max: 780 },
};

// Wraps the whole bottle, so the wave starts and ends at the same height. The front is the middle.
const LABEL_20 = {
  width: 2048,
  height: 1327,
  static(g, ink) {
    g.fillStyle = ink.paper;
    g.fillRect(0, 0, 2048, 1327);
    const edge = (c) => {
      for (let i = 0; i <= 96; i++) {
        const y = 1327 * (0.688 + 0.034 * Math.sin((i / 96 - 0.5) * Math.PI * 2));
        if (i) c.lineTo((i / 96) * 2048, y);
        else c.moveTo(0, y);
      }
    };
    band(g, ink, { width: 2048, height: 1327, edge, top: 860, foil: 6, veins: 60 });
    g.fillStyle = ink.foil;
    for (const y of [30, 1281, 1301]) g.fillRect(0, y, 2048, 2.5);
    g.fillStyle = ink.ink;
    monogram(g, 1024, 176, 194);
    wordmark(g, 1024, 354, 82);
    text(g, 'Crafted to Stay', 1024, 826, 62);
    g.fillStyle = ink.onBand;
    text(g, 'Eau de parfum', 1024, 1168, 56);
    text(g, '20 ML | 0.68 FL. OZ', 1024, 1244, 52);
  },
  name: { box: [694, 536, 660, 150], size: 100, baseline: 636, max: 640 },
};

/**
 * A label in two layers. The artwork is painted once; the name is a small mask of its own, so changing scent
 * uploads very little and the old name can dissolve into the new one.
 */
export function createLabel(art, scale) {
  const front = surface(art.width, art.height, scale);
  // Foil and ink edges matter less than the lettering: half resolution is plenty.
  const finish = surface(art.width, art.height, scale / 2);
  const map = texture(front.canvas, { colour: true });
  const finishMap = texture(finish.canvas);

  const [x, y, width, height] = art.name.box;
  const layers = [0, 1].map(() => {
    const layer = surface(width, height, scale);
    return { ...layer, name: '', texture: texture(layer.canvas) };
  });
  const uniforms = {
    uNamePrev: { value: layers[0].texture },
    uNameNext: { value: layers[1].texture },
    uNameMix: { value: 1 },
    uNameBox: { value: new THREE.Vector4(x / art.width, 1 - (y + height) / art.height, width / art.width, height / art.height) },
    uNameInk: { value: new THREE.Color(COLOUR.ink) },
  };
  let next = 1;
  const draw = (layer) => {
    const { g } = layer;
    g.fillStyle = '#000';
    g.fillRect(0, 0, width, height);
    g.fillStyle = '#fff';
    text(g, layer.name, width / 2, art.name.baseline - y, art.name.size, { weight: 500, max: art.name.max });
    layer.texture.needsUpdate = true;
  };

  return {
    map,
    finishMap,
    uniforms,
    setName(name) {
      if (name === layers[next].name) return;
      // Whichever name is showing most becomes the one to leave.
      if (uniforms.uNameMix.value >= 0.5) next = 1 - next;
      layers[next].name = name;
      draw(layers[next]);
      uniforms.uNameNext.value = layers[next].texture;
      uniforms.uNamePrev.value = layers[1 - next].texture;
      uniforms.uNameMix.value = 0;
    },
    step(dt) {
      uniforms.uNameMix.value = Math.min(1, uniforms.uNameMix.value + dt / 0.55);
    },
    /** Paint the artwork. Called again once the fonts have arrived. */
    print() {
      art.static(front.g, COLOUR);
      art.static(finish.g, FINISH);
      map.needsUpdate = finishMap.needsUpdate = true;
      layers.forEach(draw);
    },
  };
}

// Sized to stay finer than the screen at the closest view; anything larger only slows the opening.
export const createLabel100 = () => createLabel(LABEL_100, 1.25);
export const createLabel20 = (scale = 1.25) => createLabel(LABEL_20, scale);
