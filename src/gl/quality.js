const WINDOW = 0.7; // seconds of frames behind each decision
const SLOW = 1 / 45;
const FAST = 1 / 55;
const HELD = 1 / 22; // browsers hold pages at 30 frames a second; anything slower is the drawing itself
const CRAWL = 1 / 14;
const CALM = 4; // seconds of fast frames before trying something better
const PIXELS = { full: 4.2e6, light: 2.7e6 }; // the most to draw, whatever the screen

const unique = (list) => [...new Set(list.map((n) => Math.round(n * 100) / 100))];

/**
 * What a device may draw, best first. The first step down simplifies what surrounds the bottles; only then does
 * the picture lose resolution, and never below a level at which the labels still read.
 */
export function ladder({ full, ratio }) {
  const sizes = full
    ? unique([Math.min(2, Math.max(1.5, ratio)), ...[1.6, 1.25, 1].filter((n) => n < Math.max(1.5, Math.min(2, ratio)))])
    : unique([2.5, 2.1, 1.75].map((n) => Math.min(n, Math.max(1.5, ratio))));
  return [{ dpr: sizes[0], detail: true }, ...sizes.map((dpr) => ({ dpr, detail: false }))];
}

/** Where to begin: phones at their sharpest, desktops at the screen's own resolution. */
export function firstStep(steps, { full, ratio }) {
  if (!full) return 0;
  const native = steps.findIndex((s) => s.dpr <= Math.max(1.25, ratio));
  return native < 0 ? steps.length - 1 : native;
}

/**
 * Chooses the rendering level from how steadily frames arrive, going down when they are slow and back up when they
 * are not. If the lowest level is no faster, the browser itself is holding the rate (a phone's Low Power Mode, for
 * one), so sharpness is given back for good. `?quality=full` or `?quality=light` pins a tier for testing.
 */
export function createQuality(onChange, options = {}) {
  const pinned = new URLSearchParams(location.search).get('quality');
  const small = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const full = pinned ? pinned === 'full' : !small;
  const view = { full, ratio: devicePixelRatio, ...options };
  const steps = ladder(view);
  const start = firstStep(steps, view);
  const last = steps.length - 1;
  steps.push({ dpr: steps[last].dpr * 0.6, detail: false }); // for computers with no working graphics chip
  let step = pinned ? steps.findIndex((s) => s.dpr <= Math.max(1, view.ratio)) : start;
  if (step < 0) step = 0;
  let best = 0; // the highest step still worth trying
  let locked = !!pinned;
  let frames = [];
  let span = 0;
  let skip = 12;
  let calm = 0;
  let trust = 4; // seconds of calm needed before retrying a level that was slow; doubles with each slow spell
  let before = 0; // frame time when the descent began, and where from
  let from = start;

  const move = (to) => {
    step = to;
    calm = 0;
    skip = 5; // resizing costs a few frames of its own
    onChange();
  };
  return {
    full,
    get detail() {
      return steps[step].detail;
    },
    dpr: (width, height) => Math.min(steps[step].dpr, Math.sqrt(PIXELS[full ? 'full' : 'light'] / (width * height))),
    /** Give one frame's duration, in seconds. */
    sample(dt) {
      if (locked || dt > 0.25) return;
      if (skip > 0) {
        skip -= 1;
        return;
      }
      frames.push(dt);
      span += dt;
      if (span < WINDOW) return;
      const typical = frames.sort((a, b) => a - b)[frames.length >> 1];
      frames = [];
      span = 0;
      if (typical > SLOW) {
        if (!before) {
          before = typical;
          from = step;
          trust = Math.min(120, trust * 2);
        }
        if (step < last || (step === last && typical > CRAWL)) {
          best = Math.max(best, step + 1);
          move(step + 1);
        } else if (before < HELD && typical > before * 0.9 && from < step) {
          locked = true;
          move(from);
        }
        return;
      }
      before = 0;
      calm = typical < FAST ? calm + WINDOW : 0;
      if (calm >= CALM && step > best) move(step - 1);
      else if (calm >= trust && best > 0) best -= 1; // the slow spell may have been something else
    },
  };
}
