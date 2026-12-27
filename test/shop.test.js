import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { scents, searchScents } from '../src/data/catalog.js';
import { createBag } from '../src/shop/bag.js';
import { ACTS, BLEND, copyPresence, storyProgress } from '../src/scroll/acts.js';
import { NOTES, NOTE_KEYS } from '../src/data/notes.js';
import { THEMES } from '../src/data/themes.js';
import { KINDS } from '../src/data/kinds.js';
import { pictureName } from '../src/data/pictures.js';
import { SCENES } from '../src/gl/scenery/worlds.js';
import { keepClear } from '../src/gl/effects/clear.js';
import { createQuality, firstStep, ladder } from '../src/gl/quality.js';

// Copied verbatim from the original single-file site: name, 20 ml price, 100 ml price.
const original = [
  [249, 1099, 'Rebel|Velvet Resin|Halo Flora|Pink Nectar|Blackwood|Pacific Echo'],
  [299, 1299, 'Shams|The beaches|Aqua Desire|Aqua Frost|Coffee crush|Eternal love|Millionaire|Gentleman code|Homme Noir|Musky secret|Apple Rush'],
  [349, 1399, 'Desert aura|Chill Wave|Intense aura|Crimson fruit|Player'],
].flatMap(([a, b, n]) => n.split('|').map((x) => [x, a, b]));

test('catalogue matches the original site', () => {
  assert.equal(scents.length, 22);
  assert.deepEqual(scents.map((s) => [s.name, s.prices['20 ml'], s.prices['100 ml']]), original);
});

test('search ignores case and outer spaces', () => {
  assert.deepEqual(searchScents(' AQUA ').map((s) => s.name), ['Aqua Desire', 'Aqua Frost']);
});

test('bag totals, removes lines at zero and rejects unknown items', () => {
  const bag = createBag();
  bag.add('Rebel', '20 ml');
  bag.add('Rebel', '20 ml');
  bag.add('Rebel', '100 ml');
  assert.equal(bag.count(), 3);
  assert.equal(bag.total(), 249 * 2 + 1099);
  bag.remove('Rebel', '100 ml');
  assert.equal(bag.lines().length, 1);
  assert.throws(() => bag.add('Nope', '20 ml'));
});

test('order goes to the Stay Note number with the original wording', () => {
  const bag = createBag();
  bag.add('Chill Wave', '20 ml');
  const url = new URL(bag.orderUrl());
  assert.equal(url.origin + url.pathname, 'https://wa.me/917698799202');
  assert.equal(url.searchParams.get('text'), 'Hi Stay Note, I want to order:\nChill Wave 20 ml x 1\nTotal ₹349');
});

test('story progress meets every act boundary and stays in range', () => {
  const tops = [0, 100, 300];
  tops.forEach((t, i) => assert.equal(storyProgress(t, tops, 2000), ACTS[i].from));
  assert.equal(storyProgress(2000, tops, 2000), 1);
  assert.equal(storyProgress(-50, tops, 2000), 0);
  assert.equal(storyProgress(9999, tops, 2000), 1);
});

test('petals can never rest on the title, wherever they or it are', () => {
  const box = { left: 700, top: 300, right: 1010, bottom: 420 };
  const pad = 60;
  for (let x = 600; x <= 1100; x += 7) {
    for (let y = 200; y <= 520; y += 7) {
      const [px, py] = keepClear(x, y, box, pad);
      const inside = px > box.left - pad + 0.01 && px < box.right + pad - 0.01 && py > box.top - pad + 0.01 && py < box.bottom + pad - 0.01;
      assert.ok(!inside, `${x},${y} -> ${px},${py}`);
    }
  }
  assert.deepEqual(keepClear(855, 360, box, pad).map(Number.isFinite), [true, true]);
  assert.deepEqual(keepClear(100, 100, box, pad), [100, 100]);
});

test('copy arrives with its act and is gone before the scene travels', () => {
  for (const act of ACTS) {
    const release = act.to - 0.3 * (act.to - act.from);
    assert.equal(copyPresence(act.from + 0.001, act, release), 1, `${act.id} is readable on arrival`);
    if (act.from) assert.equal(copyPresence(act.from - BLEND / 2, act, release), 0, `${act.id} waits for the scene`);
    if (act.to < 1) assert.equal(copyPresence(act.to - BLEND / 2, act, release), 0, `${act.id} has left`);
  }
  assert.equal(copyPresence(1, ACTS.at(-1), 0.99), 1);
});

test('every perfume has a world of its own', () => {
  assert.deepEqual(Object.keys(THEMES).sort(), scents.map((s) => s.name).sort());
  const looks = new Set();
  for (const [name, t] of Object.entries(THEMES)) {
    assert.ok(SCENES.includes(t.scene), `${name}: ${t.scene}`);
    assert.ok(t.mood.length > 3 && t.mood.length <= 26, `${name}: "${t.mood}" fits under the name`);
    for (const key of ['base', 'core', 'edge', 'spill', 'detail', 'rim', 'wash']) assert.match(t[key], /^#[0-9a-f]{6}$/i, `${name} ${key}`);
    assert.equal(!t.pieces, t.tints.length === 0, `${name} pieces and tints go together`);
    looks.add([t.scene, t.variant, t.base, t.pieces].join());
  }
  assert.equal(looks.size, scents.length);
});

test('every perfume has its pictures and exactly one quick filter', () => {
  assert.deepEqual(Object.values(KINDS).flat().sort(), scents.map((s) => s.name).sort());
  for (const { name } of scents) {
    for (const size of ['small', 'large']) {
      assert.ok(existsSync(new URL(`../src/assets/products/${pictureName(name)}-${size}.webp`, import.meta.url)), `${name} ${size}`);
    }
  }
});

test('any published notes belong to real perfumes', () => {
  for (const [name, notes] of Object.entries(NOTES)) {
    assert.ok(scents.some((s) => s.name === name), name);
    assert.deepEqual(Object.keys(notes).sort(), [...NOTE_KEYS].sort());
  }
});

function run(options, frame, seconds = 30) {
  globalThis.location = { search: '' };
  globalThis.innerWidth = 1000;
  globalThis.innerHeight = 900;
  globalThis.devicePixelRatio = options.ratio;
  globalThis.matchMedia = () => ({ matches: !options.full });
  const seen = [];
  const quality = createQuality(() => seen.push(quality.dpr(390, 844)));
  for (let t = 0; t < seconds; ) {
    const dt = frame(t, quality);
    quality.sample(dt);
    t += dt;
  }
  return { quality, end: quality.dpr(390, 844), low: Math.min(...seen, quality.dpr(390, 844)) };
}

test('sharpness: phones stay sharp, even when the browser holds them at 30 frames a second', () => {
  const phone = { full: false, ratio: 3 };
  assert.equal(run(phone, () => 1 / 60).end, 2.5);
  assert.equal(run(phone, () => 1 / 30).end, 2.5);
  assert.ok(run(phone, () => 1 / 25).low >= 1.75);
  assert.ok(run(phone, () => 1 / 9).end < 1.75, 'a device that crawls is not mistaken for one held at 30');
});

test('sharpness: slow desktops drop their extras first, never go below the screen, and recover', () => {
  const desktop = { full: true, ratio: 1 };
  assert.ok(run(desktop, () => 1 / 60).end >= 1.5);
  assert.ok(run(desktop, (t, q) => (q.detail ? 1 / 30 : 1 / 60)).end >= 1.25);
  assert.ok(run(desktop, () => 1 / 38).low >= 1);
  assert.ok(run(desktop, (t) => (t < 3 ? 1 / 25 : 1 / 60), 60).end >= 1.25);
  for (const ratio of [1, 1.25, 1.5, 2, 3]) {
    for (const full of [true, false]) {
      const steps = ladder({ full, ratio });
      assert.ok(steps[0].detail && steps.slice(1).every((s) => !s.detail) && steps[1].dpr === steps[0].dpr);
      assert.ok(steps[firstStep(steps, { full, ratio })].dpr >= Math.min(ratio, 1.25));
    }
  }
});
