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

document.querySelectorAll('.pane .quote, #manifesto').forEach(splitWords);

let selected = findScent(DEFAULT_SCENT);
let act = null;

/** False once the shop completely covers the canvas, which then need not be drawn. Its top corners are rounded. */
const sheet = $('.shop');
const uncovered = () => sheet.getBoundingClientRect().top > -30;
const narrow = matchMedia('(max-width: 759px)');

/** The part of a small first screen, top to bottom, that the header and the controls leave to the bottles. */
const heroRoom = () => ({
  top: $('.head').getBoundingClientRect().bottom,
  bottom: $(narrow.matches ? '.pane--hero h1' : '.hero__buy').offsetTop,
});

/** What floating pieces must leave clear: the first screen's copy and controls. */
const textAreas = ['.head', '.pane--hero h1 span:first-child', '.pane--hero h1 span:last-child', '.hero__buy'].map($);
const textBoxes = () => textAreas.map((el) => el.getBoundingClientRect());

/** The perfumes one step either side of the chosen one. */
const neighbours = () => [1, -1].map((by) => scents[(scents.indexOf(selected) + by + scents.length) % scents.length]);

const scroll = createScroll({
  reducedMotion,
  onProgress: (p) => {
    progress = p;
    timeline.seek(p);
    root.toggleAttribute('data-shop', sheet.getBoundingClientRect().top < innerHeight * 0.9);
  },
  onAct: (id) => {
    act = id;
    root.dataset.act = id;
  },
  onTick: (time, dt) => {
    const visible = uncovered();
    if (flat) {
      timeline.seek(progress); // the stage may still be warming up behind the page
      document.body.style.backgroundColor = act === 'halo' ? THEMES[selected.name].base : timeline.state.backdrop;
    }
    if (stage && visible) stage.render(time, dt);
  },
});

const cursor = createCursor({ reducedMotion });
const shop = createShop({
  bag: createBag(),
  scroll,
  onScent: (scent) => {
    selected = scent;
    stage?.setScent(scent);
    if (act === 'halo') stage?.anticipate(neighbours());
  },
  onDialog: cursor.raise,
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
    made = createStage(canvas, timeline.state, { reducedMotion, heroRoom, textBoxes });
    timeline.seek(0);
    made.setScent(selected);
    await made.prepare((f) => loader.to(40 + f * 58));
    stage = made;
    stage.setScent(selected); // it may have been changed meanwhile
    document.body.style.backgroundColor = '';
    // The second scene is made once the opening has played, or at once if the visitor is already on the move.
    setTimeout(() => stage.finish().then(() => stage.anticipate(neighbours())), 1200);
  } catch (error) {
    console.warn('3D stage unavailable', error);
    made?.dispose();
  }
  flat = !stage;
  root.toggleAttribute('data-flat', flat);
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
