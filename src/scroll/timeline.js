import gsap from 'gsap';
import { ACTS, BLEND } from './acts.js';

// One pose on entering and one on leaving each act: the camera drifts inside an act and travels between acts.
// `side` slides the subject across the frame (-1 left, 1 right). Distances suit a 16:9 frame.
const POSES = {
  halo: [
    { x: 0, y: 2.4, z: 15.2, ty: 2.25, side: 0, roll: 0, turn: -0.18, uncap: 0 },
    { x: 0, y: 2.1, z: 14.6, ty: 2.3, side: 0, roll: 0, turn: 0.12, uncap: 0 },
  ],
  stone: [
    { x: -1.2, y: 1.7, z: 14.6, ty: 2.25, side: 0.38, roll: 0, turn: -0.35, uncap: 0 },
    { x: 0.5, y: 1.1, z: 13.8, ty: 2.4, side: 0.38, roll: 0, turn: 0.1, uncap: 0 },
  ],
  flora: [
    { x: 0, y: 2.6, z: 14, ty: 2.45, side: -0.36, roll: 0.244, turn: -0.1, uncap: 0 },
    { x: 0.4, y: 2.8, z: 13.2, ty: 2.45, side: -0.36, roll: 0.244, turn: 0.25, uncap: 0 },
  ],
  ritual: [
    { x: 0, y: 3, z: 14, ty: 2.7, side: 0.32, roll: 0, turn: -0.15, uncap: 0 },
    { x: 0, y: 3.4, z: 16, ty: 3.15, side: 0.32, roll: 0, turn: 0.1, uncap: 1 },
  ],
  collection: [
    { x: 0, y: 3.1, z: 16, ty: 2.1, side: -0.55, roll: 0, turn: 0, uncap: 0 },
    { x: 0, y: 3.1, z: 16, ty: 2.1, side: -0.55, roll: 0, turn: 0, uncap: 0 },
  ],
};

// Light, and which pieces are on set (0 away, 1 in place). `solo` hands the choice of bottle to the size switch.
const STAGING = {
  halo: { backdrop: '#0C0806', env: 0.75, key: 0.7, rim: 7, rimColor: '#E8A862', keyColor: '#FFE2BD', glow: 1.15, signatureX: -0.68, travelX: 1.1, travel: 1, solo: 0, basalt: 0, travertine: 0, floor: 1, gloss: 0.62, bloom: 0.4 },
  stone: { backdrop: '#0B0908', env: 0.55, key: 2.6, rim: 10, rimColor: '#E8A862', keyColor: '#FFC98A', glow: 1.5, signatureX: 0, travelX: 1.7, travel: 0, solo: 0, basalt: 1, travertine: 0, floor: 0, gloss: 0.4, bloom: 0.5 },
  flora: { backdrop: '#EBCBC6', env: 0.95, key: 1.8, rim: 2.5, rimColor: '#FFE9E2', keyColor: '#FFF1EA', glow: 0.25, signatureX: 0, travelX: 1.7, travel: 0, solo: 0, basalt: 0, travertine: 0, floor: 0, gloss: 0.4, bloom: 0.12 },
  ritual: { backdrop: '#1C1511', env: 0.85, key: 1.4, rim: 5, rimColor: '#D4A14A', keyColor: '#FFF1DC', glow: 0.6, signatureX: -0.75, travelX: 1.15, travel: 1, solo: 0, basalt: 0, travertine: 0, floor: 1, gloss: 0.5, bloom: 0.35 },
  collection: { backdrop: '#EFE7DC', env: 0.95, key: 3.9, rim: 1.2, rimColor: '#FFE2B8', keyColor: '#FFF1DE', glow: 0.2, signatureX: -0.7, travelX: -0.7, travel: 1, solo: 1, basalt: 0, travertine: 1, floor: 0, gloss: 0.4, bloom: 0.06 },
};

// isHalo, isStone, ...: how much of each act's backdrop is showing. They always add up to 1.
const weightKey = (id) => `is${id[0].toUpperCase()}${id.slice(1)}`;
for (const { id } of ACTS) for (const other of ACTS) STAGING[id][weightKey(other.id)] = other.id === id ? 1 : 0;

/** The master timeline. Its duration is 1, so its time is story progress. It writes into `state`. */
export function createTimeline() {
  const first = ACTS[0].id;
  const state = { ...POSES[first][0], ...STAGING[first] };
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  ACTS.forEach((act, i) => {
    const end = i === ACTS.length - 1 ? 1 : act.to - BLEND;
    if (i > 0) {
      tl.to(state, { ...POSES[act.id][0], ...STAGING[act.id], duration: BLEND, ease: 'sine.inOut' }, act.from - BLEND);
    }
    tl.to(state, { ...POSES[act.id][1], duration: end - act.from }, act.from);
  });
  return { state, seek: (p) => tl.time(p), kill: () => tl.kill() };
}
