/**
 * Keep a point out of a rectangle grown by `pad`. A point inside slides out along the line from the
 * rectangle's centre, so its path stays continuous while either of them moves.
 */
export function keepClear(x, y, box, pad) {
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const dx = x - cx;
  const dy = y - cy || 1e-3;
  const depth = Math.max(Math.abs(dx) / ((box.right - box.left) / 2 + pad), Math.abs(dy) / ((box.bottom - box.top) / 2 + pad));
  return depth >= 1 ? [x, y] : [cx + dx / depth, cy + dy / depth];
}
