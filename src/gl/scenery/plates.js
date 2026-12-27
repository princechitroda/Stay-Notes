import * as THREE from 'three';
import { PLATES, STAGE, STAGES } from '../../data/plates.js';
import { pictureName } from '../../data/pictures.js';

const files = import.meta.glob('../../assets/scenes/*.webp', { eager: true, query: '?url', import: 'default' });
const KEEP = 7; // pictures held at once: the chosen perfume's, its neighbours', the second scene's, and a few to step back to

/** The photographed sets, fetched when a perfume first needs one and let go again when others take its place. */
export function createPlates() {
  const plates = new Map(); // least recently used first
  let held = null; // the chosen perfume's, never let go
  const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', colorSpaceConversion: 'none' });

  function load(renderer, plate) {
    return loader.loadAsync(plate.url).then((image) => {
      if (plate.gone) return image.close();
      const texture = new THREE.Texture(image);
      texture.flipY = false; // already upright
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping; // very wide or tall windows see past the edge
      texture.anisotropy = 2;
      texture.needsUpdate = true;
      renderer.initTexture(texture);
      plate.texture = texture;
      plate.ready = true;
    });
  }

  return {
    /** The set for a perfume in one of the two shapes. `ready` turns true once it can be drawn. `hold` keeps it. */
    get(name, shape, hold = false) {
      const key = `${pictureName(name)}-${shape}`;
      const plate = plates.get(key) ?? { name, url: files[`../../assets/scenes/${key}.webp`], ...(name === STAGE ? STAGES : PLATES)[shape], shade: 0, tint: null, amount: 0, ready: false };
      plates.delete(key);
      plates.set(key, plate);
      if (hold) held = plate;
      for (const [old, p] of plates) {
        if (plates.size <= KEEP) break;
        if (p.amount > 0 || p === plate || p === held || p.name === STAGE) continue;
        p.gone = true;
        p.texture?.dispose();
        p.texture?.image.close();
        plates.delete(old);
      }
      return plate;
    },
    /** Resolves when the picture is on the graphics chip, or when it cannot be had; asking again then tries again. */
    prepare(renderer, plate) {
      plate.started ??= load(renderer, plate).catch(() => (plate.started = null));
      return plate.started;
    },
    all: () => [...plates.values()],
    dispose() {
      for (const p of plates.values()) p.texture?.dispose();
    },
  };
}
