import * as THREE from 'three';

/** Turn corner points [x, y, fillet] into a smooth outline, so glass edges catch light instead of faceting. */
export function filletProfile(corners, steps = 10) {
  const points = corners.map(([x, y]) => new THREE.Vector2(x, y));
  const out = [];
  corners.forEach(([, , fillet = 0], i) => {
    const p = points[i];
    if (!fillet || i === 0 || i === points.length - 1) {
      out.push(p.clone());
      return;
    }
    const toPrev = points[i - 1].clone().sub(p);
    const toNext = points[i + 1].clone().sub(p);
    const reach = Math.min(fillet, toPrev.length() * 0.49, toNext.length() * 0.49);
    const a = p.clone().add(toPrev.setLength(reach));
    const b = p.clone().add(toNext.setLength(reach));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      out.push(
        new THREE.Vector2()
          .addScaledVector(a, (1 - t) ** 2)
          .addScaledVector(p, 2 * t * (1 - t))
          .addScaledVector(b, t * t),
      );
    }
  });
  return out;
}

export const lathe = (corners, segments = 96) => new THREE.LatheGeometry(filletProfile(corners), segments);
