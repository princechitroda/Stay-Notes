import { band, COLOUR, FINISH, FONT, monogram, surface, text, texture, wordmark } from '../lib/print.js';

// Artwork for the two real labels. Each is laid out in its own units and painted at any resolution.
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
  name: (g, name) => text(g, name, 512, 500, 100, { weight: 500, max: 780 }),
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
  name: (g, name) => text(g, name, 1024, 636, 100, { weight: 500, max: 640 }),
};

/** A label whose fixed artwork is painted once; changing the scent only redraws the name. */
function createLabel(art, scale) {
  const base = surface(art.width, art.height, scale);
  const front = surface(art.width, art.height, scale);
  // Foil and ink edges matter less than the lettering: half resolution is plenty.
  const finish = surface(art.width, art.height, scale / 2);
  const map = texture(front.canvas, { colour: true });
  const finishMap = texture(finish.canvas);
  let current = '';
  const draw = () => {
    front.g.drawImage(base.canvas, 0, 0, art.width, art.height);
    front.g.fillStyle = COLOUR.ink;
    art.name(front.g, current);
    map.needsUpdate = true;
  };
  return {
    map,
    finishMap,
    setName(name) {
      if (name === current) return;
      current = name;
      draw();
    },
    /** Paint the fixed artwork. Called again once the fonts have arrived. */
    print() {
      art.static(base.g, COLOUR);
      art.static(finish.g, FINISH);
      finishMap.needsUpdate = true;
      draw();
    },
  };
}

export const createLabels = (full) => ({ ml100: createLabel(LABEL_100, full ? 2 : 1), ml20: createLabel(LABEL_20, full ? 1.5 : 1) });
