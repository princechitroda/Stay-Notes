import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/montserrat/300.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
// Used only inside the printed labels.
import '@fontsource/jost/latin-400.css';
import '@fontsource/jost/latin-500.css';
import '@fontsource/belleza/latin-400.css';
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/site.css';
import gsap from 'gsap';
import { DEFAULT_SCENT, findScent, scents } from './data/catalog.js';
import { THEMES } from './data/themes.js';
import { createBag } from './shop/bag.js';
import { createShop } from './ui/shop.js';
import { createClips } from './ui/clips.js';
import { createLoader } from './ui/loader.js';
import { createCursor } from './ui/cursor.js';
import { splitWords } from './ui/words.js';
import { createTimeline } from './scroll/timeline.js';
import { createScroll } from './scroll/controller.js';

const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const canvas = $('#stage');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const timeline = createTimeline();
let stage = null;
let flat = false; // no WebGL: the page's own background stands in for the scene
let progress = 0;

document.querySelectorAll('.pane h2, .pane .quote, #flora .verse, #manifesto').forEach(splitWords);

// The Halo Flora title as laid out on screen: the lines of text, not their wider column.
const titleLines = [...document.querySelectorAll('#flora .pane > *')].map((el) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range;
});
const titleBox = () => {
  const lines = titleLines.flatMap((range) => [...range.getClientRects()]);
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const l of lines) {
    box.left = Math.min(box.left, l.left);
    box.top = Math.min(box.top, l.top);
    box.right = Math.max(box.right, l.right);
    box.bottom = Math.max(box.bottom, l.bottom);
  }
  return box;
};

// The third act belongs to Halo Flora, so the bottle wears that label there whatever is selected.
let selected = findScent(DEFAULT_SCENT);
let act = null;
const dress = () => stage?.setScent(act === 'flora' ? findScent('Halo Flora') : selected);

/** False while the page completely covers the canvas, which then need not be drawn. */
const list = $('.shop__list');
const about = $('.about');
const narrow = matchMedia('(max-width: 759px)');
const uncovered = () =>
  narrow.matches ? list.getBoundingClientRect().top > 0 : about.getBoundingClientRect().top + innerHeight * 0.45 > 0;

/** The part of a small first screen, top to bottom, that the header and the controls leave to the bottles. */
const heroRoom = () => ({
  top: $('.head').getBoundingClientRect().bottom,
  bottom: $(narrow.matches ? '.pane--hero h1' : '.hero__buy').offsetTop,
});

/** What floating pieces must leave clear: the copy and controls of the act on show. */
const TEXT = { halo: ['.head', '.pane--hero h1 span:first-child', '.pane--hero h1 span:last-child', '.hero__buy'], collection: ['.head', '.shop__list'] };
const textAreas = Object.fromEntries(Object.entries(TEXT).map(([id, list]) => [id, list.map($)]));
const textBoxes = (id) => textAreas[id].map((el) => el.getBoundingClientRect());

/** The perfumes one step either side of the chosen one. */
const neighbours = () => [1, -1].map((by) => scents[(scents.indexOf(selected) + by + scents.length) % scents.length]);

const scroll = createScroll({
  reducedMotion,
  onProgress: (p) => {
    progress = p;
    timeline.seek(p);
  },
  onAct: (id) => {
    act = id;
    root.dataset.act = id;
    dress();
  },
  onTick: (time, dt) => {
    const visible = uncovered();
    if (flat) {
      timeline.seek(progress); // the stage may still be warming up behind the page
      document.body.style.backgroundColor = act === 'halo' ? THEMES[selected.name].base : timeline.state.backdrop;
    }
    if (stage && visible) stage.render(time, dt, progress);
  },
});

const cursor = createCursor({ reducedMotion });
const shop = createShop({
  bag: createBag(),
  scroll,
  onScent: (scent) => {
    selected = scent;
    root.style.setProperty('--wash', THEMES[scent.name].wash);
    dress();
    if (act === 'halo') stage?.anticipate(neighbours());
  },
  onSize: (size) => stage?.setSize(size),
  onBag: cursor.raise,
});

const clips = createClips($('#photos'), { reducedMotion });

const reveal = new IntersectionObserver(
  ([entry]) => {
    if (!entry.isIntersecting) return;
    reveal.disconnect();
    gsap.to(entry.target, { '--show': 1, duration: reducedMotion ? 0 : 1.8, ease: 'power1.out' });
  },
  { threshold: 0.4 },
);
reveal.observe($('#manifesto'));

/** Load and warm the 3D stage. Without WebGL the backdrop colour still follows the story and the shop still sells. */
async function prepare(loader) {
  let made = null;
  try {
    const { createStage } = await import('./gl/stage.js');
    loader.to(40);
    made = createStage(canvas, timeline.state, { reducedMotion, titleBox, heroRoom, textBoxes });
    timeline.seek(0);
    made.setScent(selected);
    await made.prepare((f) => loader.to(40 + f * 58));
    stage = made;
    stage.setSize($('[data-size-pick][aria-pressed="true"]').dataset.sizePick);
    dress();
    document.body.style.backgroundColor = '';
    // The other acts are made once the opening has played, or at once if the visitor is already on the move.
    setTimeout(() => stage.finish().then(() => stage.anticipate(neighbours())), 1200);
  } catch (error) {
    console.warn('3D stage unavailable', error);
    made?.dispose();
  }
  flat = !stage;
  timeline.seek(progress);
}

const PATIENCE = 8000; // ms before the shop opens without waiting for the stage, which joins when it is ready

async function open() {
  const loader = createLoader($('#loader'), { reducedMotion });
  loader.to(18);
  scroll.pause();
  await Promise.race([prepare(loader), new Promise((late) => setTimeout(late, PATIENCE))]);
  flat = !stage;
  loader.finish();
  scroll.resume();
  // The sun rises and the headline arrives as the counter clears.
  const still = reducedMotion ? 0 : 1;
  if (stage && still) gsap.fromTo(stage.opening, { value: 0 }, { value: 1, duration: 2.6, ease: 'power3.out' });
  gsap.to(root, { '--open': 1, duration: 0.9 * still, delay: 0.1 * still, ease: 'power2.out' });
}
open();

import.meta.hot?.dispose(() => {
  reveal.disconnect();
  clips.dispose();
  shop.dispose();
  cursor.dispose();
  scroll.dispose();
  timeline.kill();
  stage?.dispose();
});
