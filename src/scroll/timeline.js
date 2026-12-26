import gsap from 'gsap';
import { ACTS, BLEND } from './acts.js';

// One pose on entering and one on leaving each act: the camera drifts inside an act and travels between acts.
// `side` slides the subject across the frame (-1 left, 1 right). Distances suit a 16:9 frame.
const POSES = {
  halo: [
    { x: 0, y: 2.5, z: 14.2, ty: 2.25, side: 0, roll: 0, turn: 0 },
    { x: 0, y: 2.3, z: 13.4, ty: 2.3, side: 0, roll: 0, turn: 0.25 },
  ],
  stone: [
    { x: -1.1, y: 1.3, z: 8.6, ty: 2.3, side: 0.35, roll: 0, turn: 0.5 },
    { x: -0.3, y: 1.0, z: 7.8, ty: 2.4, side: 0.35, roll: 0, turn: 0.9 },
  ],
  flora: [
    { x: 0, y: 2.6, z: 13.6, ty: 2.35, side: -0.4, roll: 0.244, turn: 0.9 },
    { x: 0.4, y: 2.8, z: 13, ty: 2.35, side: -0.4, roll: 0.244, turn: 1.2 },
  ],
  ritual: [
    { x: 0, y: 3.2, z: 12.4, ty: 2.9, side: 0.35, roll: 0, turn: 0.4 },
    { x: 0, y: 3.2, z: 13.4, ty: 2.6, side: 0.35, roll: 0, turn: 0.1 },
  ],
  collection: [
    { x: 0, y: 2.8, z: 14, ty: 2.3, side: -0.55, roll: 0, turn: 0 },
    { x: 0, y: 2.8, z: 14, ty: 2.3, side: -0.55, roll: 0, turn: 0 },
  ],
};

const LIGHT = {
  halo: { backdrop: '#0C0806', env: 0.75, key: 0.5, rim: 7, rimColor: '#E8A862', keyColor: '#FFE2BD' },
  stone: { backdrop: '#0B0908', env: 0.6, key: 1.6, rim: 9, rimColor: '#E8A862', keyColor: '#FFD09A' },
  flora: { backdrop: '#EBCBC6', env: 1, key: 1.6, rim: 2.5, rimColor: '#FFE9E2', keyColor: '#FFF1EA' },
  ritual: { backdrop: '#1C1511', env: 0.85, key: 1.1, rim: 5, rimColor: '#D4A14A', keyColor: '#FFF1DC' },
  collection: { backdrop: '#EFE7DC', env: 1, key: 2.2, rim: 1.5, rimColor: '#FFE2B8', keyColor: '#FFF0D6' },
};

/** The master timeline. Its duration is 1, so its time is story progress. It writes into `state`. */
export function createTimeline() {
  const first = ACTS[0].id;
  const state = { ...POSES[first][0], ...LIGHT[first] };
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  ACTS.forEach((act, i) => {
    const start = i === 0 ? 0 : act.from;
    const end = i === ACTS.length - 1 ? 1 : act.to - BLEND;
    if (i > 0) {
      tl.to(state, { ...POSES[act.id][0], ...LIGHT[act.id], duration: BLEND, ease: 'sine.inOut' }, act.from - BLEND);
    }
    tl.to(state, { ...POSES[act.id][1], duration: end - start }, start);
  });
  return { state, seek: (p) => tl.time(p), kill: () => tl.kill() };
}
