const SLOW = 1 / 42; // seconds per frame, smoothed
const PATIENCE = 1.2; // seconds of slow frames before stepping down
const FLOOR = 0.55;

/**
 * Rendering cost. Phones and small windows start on the light tier: no bloom pass, fewer noise octaves and
 * particles. On any device, sustained slow frames lower the resolution a step at a time.
 * `?quality=full` or `?quality=light` pins a tier for testing and turns the stepping off.
 */
export function createQuality(onChange) {
  const pinned = new URLSearchParams(location.search).get('quality');
  const small = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const full = pinned ? pinned === 'full' : !small;
  let scale = 1;
  let average = 1 / 60;
  let slowFor = 0;
  return {
    full,
    get dpr() {
      return Math.min(devicePixelRatio, full ? 2 : 1.5) * scale;
    },
    sample(dt) {
      if (pinned || scale <= FLOOR) return;
      average += (dt - average) * 0.06;
      slowFor = average > SLOW ? slowFor + dt : 0;
      if (slowFor < PATIENCE) return;
      scale = Math.max(FLOOR, scale * 0.84);
      average = 1 / 60;
      slowFor = 0;
      onChange();
    },
  };
}
