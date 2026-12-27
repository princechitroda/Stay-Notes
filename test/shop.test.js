import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { scents, searchScents } from '../src/data/catalog.js';
import { createBag } from '../src/shop/bag.js';
import { ACTS, BLEND, copyPresence, storyProgress } from '../src/scroll/acts.js';
import { NOTES, NOTE_KEYS } from '../src/data/notes.js';
import { THEMES } from '../src/data/themes.js';
import { KINDS } from '../src/data/kinds.js';
import { pictureName } from '../src/data/pictures.js';
import { PLATES, plateFor, STAGE, STAGES } from '../src/data/plates.js';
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

test('copy arrives with its act and is gone before the scene travels', () => {
  for (const act of ACTS) {
    const release = act.to - 0.3 * (act.to - act.from);
    assert.equal(copyPresence(act.from + 0.001, act, release), 1, `${act.id} is readable on arrival`);
    if (act.from) assert.equal(copyPresence(act.from - BLEND / 2, act, release), 0, `${act.id} waits for the scene`);
    if (act.to < 1) assert.equal(copyPresence(act.to - BLEND / 2, act, release), 0, `${act.id} has left`);
  }
  assert.equal(copyPresence(1, ACTS.at(-1), 0.99), 1);
});

test('every perfume has words and colours of its own', () => {
  assert.deepEqual(Object.keys(THEMES).sort(), scents.map((s) => s.name).sort());
  for (const [name, t] of Object.entries(THEMES)) {
    assert.ok(t.mood.length > 3 && t.mood.length <= 26, `${name}: "${t.mood}" fits under the name`);
    for (const key of ['base', 'edge', 'spill', 'rim', 'wash']) assert.match(t[key], /^#[0-9a-f]{6}$/i, `${name} ${key}`);
    assert.ok(t.shade >= 0 && t.shade <= 1.4, name);
  }
  assert.equal(new Set(Object.values(THEMES).map((t) => t.mood)).size, scents.length);
});

/** Width and height from the header of a lossy webp file. */
function webpSize(url) {
  const data = readFileSync(url);
  assert.equal(data.toString('latin1', 12, 16), 'VP8 ', `${url} is a plain lossy webp`);
  return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
}

test('every perfume has its own set, in both shapes, as light as it should be', () => {
  const seen = new Set();
  for (const name of [...scents.map((s) => s.name), STAGE]) {
    for (const [shape, { pixels, width, height }] of Object.entries(name === STAGE ? STAGES : PLATES)) {
      const url = new URL(`../src/assets/scenes/${pictureName(name)}-${shape}.webp`, import.meta.url);
      assert.deepEqual(webpSize(url), pixels, `${name} ${shape}`);
      assert.ok(Math.abs(pixels[0] / pixels[1] - width / height) < 0.01, `${shape} is not stretched`);
      assert.ok(statSync(url).size < 260e3, `${name} ${shape} is ${statSync(url).size} bytes`);
      seen.add(createHash('sha1').update(readFileSync(url)).digest('hex'));
    }
  }
  assert.equal(seen.size, scents.length * 2 + 2);
  assert.equal(plateFor(390, 844), 'tall');
  assert.equal(plateFor(1280, 720), 'wide');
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
