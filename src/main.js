import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
// Used only inside the printed labels.
import '@fontsource/jost/latin-400.css';
import '@fontsource/jost/latin-500.css';
import '@fontsource/belleza/latin-400.css';
import './styles/tokens.css';
import './styles/site.css';
import gsap from 'gsap';
import { THEMES } from './data/themes.js';
import { createBag } from './shop/bag.js';
import { createShop, picture } from './ui/shop.js';
import { createClips } from './ui/clips.js';
import { createLoader } from './ui/loader.js';
import { createCursor } from './ui/cursor.js';

const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const hero = $('.hero');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const upright = matchMedia('(max-width: 759px), (orientation: portrait)');
let stage = null;
let selected = null;

/** The part of the first screen, top to bottom, that the header and the words leave to the bottles. */
const room = () => ({ top: $('.head').offsetHeight, bottom: $(upright.matches ? '.hero h1' : '.hero__copy').offsetTop - 12 });

/** Bring `el` to the top of the screen, or `below` pixels under it. The page itself scrolls as any other does. */
function scrollTo(el, { below = 0, immediate = false } = {}) {
  window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - below, behavior: immediate || reducedMotion ? 'instant' : 'smooth' });
}

/** Without WebGL a photograph of the chosen perfume stands in for the bottles. */
function drawFlat() {
  if (root.dataset.flat !== undefined) hero.style.setProperty('--picture', `url("${picture(selected.name, 'paper')}")`);
}

const cursor = createCursor({ reducedMotion });
const shop = createShop({
  bag: createBag(),
  scrollTo,
  onScent: (scent) => {
    selected = scent;
    hero.style.setProperty('--paper', THEMES[scent.name].paper);
    stage?.setScent(scent);
    drawFlat();
  },
  onDialog: cursor.raise,
});
const clips = createClips($('#photos'), { reducedMotion });

// The header is part of the first screen until the page moves.
const onScroll = () => root.toggleAttribute('data-moved', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// The bottles are only drawn while they can be seen.
let visible = true;
const seen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
seen.observe(hero);
const tick = (time, delta) => {
  if (stage && visible) stage.render(time, Math.min(delta / 1000, 0.1));
};
gsap.ticker.add(tick);
gsap.ticker.lagSmoothing(0);

/** Load and warm the 3D stage. */
async function prepare(loader) {
  let made = null;
  try {
    const { createStage } = await import('./gl/stage.js');
    loader.to(40);
    made = createStage($('#stage'), { reducedMotion, room });
    made.setScent(selected);
    await made.prepare((f) => loader.to(40 + f * 58));
    stage = made;
    stage.setScent(selected); // it may have been changed meanwhile
  } catch (error) {
    console.warn('3D stage unavailable', error);
    made?.dispose();
  }
}

const PATIENCE = 6000; // ms before the shop opens without waiting for the stage, which joins when it is ready
function showStage() {
  root.toggleAttribute('data-flat', !stage);
  drawFlat();
}

async function open() {
  const loader = createLoader($('#loader'), { reducedMotion });
  loader.to(18);
  const ready = prepare(loader).then(showStage);
  await Promise.race([ready, new Promise((late) => setTimeout(late, PATIENCE))]);
  showStage();
  loader.finish();
}
open();

import.meta.hot?.dispose(() => {
  removeEventListener('scroll', onScroll);
  seen.disconnect();
  gsap.ticker.remove(tick);
  clips.dispose();
  shop.dispose();
  cursor.dispose();
  stage?.dispose();
});
