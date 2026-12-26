import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/montserrat/300.css';
import '@fontsource/montserrat/400.css';
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/site.css';
import { createBag } from './shop/bag.js';
import { createShop } from './ui/shop.js';
import { createTimeline } from './scroll/timeline.js';
import { createScroll } from './scroll/controller.js';
import { createStage } from './gl/stage.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const timeline = createTimeline();

let stage = null;
try {
  stage = createStage(document.getElementById('stage'), timeline.state, { reducedMotion });
} catch (error) {
  // No WebGL: the backdrop colour still follows the story and the shop still sells.
  console.warn('3D stage unavailable', error);
}

const scroll = createScroll({
  reducedMotion,
  onProgress: (p) => timeline.seek(p),
  onTick: (time, dt) => {
    if (stage) stage.render(time, dt);
    else document.body.style.backgroundColor = timeline.state.backdrop;
  },
});
const shop = createShop({ bag: createBag(), scroll, onScent: (s) => stage?.setScent(s) });

import.meta.hot?.dispose(() => {
  shop.dispose();
  scroll.dispose();
  timeline.kill();
  stage?.dispose();
});
