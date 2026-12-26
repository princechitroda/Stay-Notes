// Story progress runs 0..1. Each act owns a fixed slice of it, whatever its height in the page,
// so filtering the collection or a long mobile list never shifts the earlier acts.
export const ACTS = [
  { id: 'halo', from: 0, to: 0.2, tone: 'dark' },
  { id: 'stone', from: 0.2, to: 0.4, tone: 'dark' },
  { id: 'flora', from: 0.4, to: 0.6, tone: 'light' },
  { id: 'ritual', from: 0.6, to: 0.76, tone: 'dark' },
  { id: 'collection', from: 0.76, to: 1, tone: 'light' },
];

// The last stretch of each act, spent travelling to the next, so a new act arrives already composed.
export const BLEND = 0.055;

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
