// Story progress runs 0..1. Each act owns a fixed slice of it, whatever its height in the page, so filtering the
// shop never shifts the scenes before it. The last act is the shop: a page that slides up over the final scene.
export const ACTS = [
  { id: 'halo', from: 0, to: 0.3, tone: 'dark' },
  { id: 'stone', from: 0.3, to: 0.6, tone: 'dark' },
  { id: 'collection', from: 0.6, to: 1, tone: 'light' },
];

// The last stretch of a scene, spent travelling to the next, so a new one arrives already composed.
export const BLEND = 0.2;

/** The acts with a 3D scene of their own. */
export const SCENES = ACTS.slice(0, -1);

/** Map a scroll position to story progress. `tops` holds each act's page offset, `end` the last scroll position. */
export function storyProgress(scroll, tops, end) {
  for (let i = ACTS.length - 1; i >= 0; i--) {
    if (scroll >= tops[i] || i === 0) {
      const bottom = i === ACTS.length - 1 ? end : tops[i + 1];
      const local = Math.min(1, Math.max(0, (scroll - tops[i]) / Math.max(1, bottom - tops[i])));
      return ACTS[i].from + local * (ACTS[i].to - ACTS[i].from);
    }
  }
}

export const actAt = (progress) => ACTS.find((a) => progress < a.to) ?? ACTS[ACTS.length - 1];

// Story progress a block of copy takes to arrive and to leave.
const ARRIVE = 0.022;
const LEAVE = 0.033;

/**
 * How much of an act's copy shows, 0 to 1. It arrives as its act settles and is gone before the scene moves on,
 * so words never cross a travelling bottle. `release` is the progress at which the pinned pane lets go.
 */
export function copyPresence(progress, act, release) {
  const arrive = act.from === 0 ? 1 : (progress - act.from + ARRIVE) / ARRIVE;
  const leave = act.to === 1 ? 1 : (Math.min(release, act.to - BLEND) + LEAVE * 0.6 - progress) / LEAVE;
  return Math.min(1, Math.max(0, Math.min(arrive, leave)));
}
