import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { band, COLOUR, FINISH, monogram, surface, text, texture, wordmark } from '../lib/print.js';
import { paper } from '../bottles/materials.js';

const W = 600;
const H = 1500;

function paint(g, ink, front) {
  const swell = front ? 0.018 : 0.006; // the sides are narrower, so the wave is shallower too
  g.fillStyle = ink.paper;
  g.fillRect(0, 0, W, H);
  // Each face starts and ends the wave at one height, so it flows round the corners.
  const edge = (c) => {
    for (let i = 0; i <= 60; i++) {
      const y = H * (0.74 + swell * Math.sin((i / 60) * Math.PI * 2));
      if (i) c.lineTo((i / 60) * W, y);
      else c.moveTo(0, y);
    }
  };
  band(g, ink, { width: W, height: H, edge, top: H * 0.72, foil: 7, veins: 26 });
  // The lid seam.
  g.fillStyle = ink.band;
  g.fillRect(0, 300, W, 3);
  g.fillStyle = ink.foil;
  g.fillRect(0, 292, W, 3);
  if (!front) return;
  g.fillStyle = ink.ink;
  monogram(g, W / 2, 500, 190);
  wordmark(g, W / 2, 690, 84);
  text(g, 'crafted to stay', W / 2, 840, 26, { track: 0.2 });
}

/** The presentation box: 1 wide, 2.5 tall, standing on y = 0. `print` repaints it once fonts arrive. */
export function createBox({ grain, full }) {
  const scale = full ? 1.4 : 0.8;
  const face = (front) => {
    const colour = surface(W, H, scale);
    const finish = surface(W, H, scale / 2);
    const map = texture(colour.canvas, { colour: true });
    const finishMap = texture(finish.canvas);
    const print = () => {
      paint(colour.g, COLOUR, front);
      paint(finish.g, FINISH, front);
      map.needsUpdate = finishMap.needsUpdate = true;
    };
    print();
    return { print, material: paper({ map, finish: finishMap, grain }) };
  };
  const front = face(true);
  const side = face(false);
  const lid = new THREE.MeshStandardMaterial({ color: COLOUR.paper, roughness: 0.8, bumpMap: grain, bumpScale: 0.35 });
  // Order: right, left, top, bottom, front, back.
  const box = new THREE.Mesh(new RoundedBoxGeometry(1, 2.5, 0.62, 4, 0.012), [side.material, side.material, lid, lid, front.material, side.material]);
  box.geometry.translate(0, 1.25, 0);
  box.castShadow = box.receiveShadow = true;
  return {
    box,
    print() {
      front.print();
      side.print();
    },
  };
}
