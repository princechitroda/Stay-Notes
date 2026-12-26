import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/montserrat/300.css';
import '@fontsource/montserrat/400.css';
// Used only inside the printed labels.
import '@fontsource/montserrat/500.css';
import '@fontsource/playfair-display/400.css';
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/site.css';
import { DEFAULT_SCENT, findScent } from './data/catalog.js';
import { createBag } from './shop/bag.js';
import { createShop } from './ui/shop.js';
import { createTimeline } from './scroll/timeline.js';
import { createScroll } from './scroll/controller.js';
import { createStage } from './gl/stage.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const timeline = createTimeline();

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

let stage = null;
let progress = 0;
try {
  stage = createStage(document.getElementById('stage'), timeline.state, { reducedMotion, titleBox });
} catch (error) {
  // No WebGL: the backdrop colour still follows the story and the shop still sells.
  console.warn('3D stage unavailable', error);
}

// The third act belongs to Halo Flora, so the bottle wears that label there whatever is selected.
let selected = findScent(DEFAULT_SCENT);
let act = null;
const dress = () => stage?.setScent(act === 'flora' ? findScent('Halo Flora') : selected);

const scroll = createScroll({
  reducedMotion,
  onProgress: (p) => {
    progress = p;
    timeline.seek(p);
  },
  onAct: (id) => {
    act = id;
    dress();
  },
  onTick: (time, dt) => {
    if (stage) stage.render(time, dt, progress);
    else document.body.style.backgroundColor = timeline.state.backdrop;
  },
});
const shop = createShop({
  bag: createBag(),
  scroll,
  onScent: (scent) => {
    selected = scent;
    dress();
  },
  onSize: (size) => stage?.setSize(size),
});

import.meta.hot?.dispose(() => {
  shop.dispose();
  scroll.dispose();
  timeline.kill();
  stage?.dispose();
});
