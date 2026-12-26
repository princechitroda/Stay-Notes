import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ACTS, BLEND, actAt, storyProgress } from './acts.js';

gsap.registerPlugin(ScrollTrigger);

/** Joins Lenis, ScrollTrigger and the GSAP ticker into one clock and reports story progress. */
export function createScroll({ reducedMotion, onProgress, onAct, onTick }) {
  const lenis = reducedMotion ? null : new Lenis({ lerp: 0.1 });
  const sections = ACTS.map((a) => document.getElementById(a.id));
  let tops = [];
  let act = null;
  let progress = 0;

  const measure = () => {
    tops = sections.map((s) => s.getBoundingClientRect().top + window.scrollY);
  };
  const update = () => {
    progress = storyProgress(window.scrollY, tops, ScrollTrigger.maxScroll(window));
    const next = actAt(progress + BLEND / 2); // text tone flips halfway through a blend
    if (next !== act) {
      act = next;
      document.documentElement.dataset.tone = act.tone;
      onAct(act.id);
    }
    onProgress(progress);
  };

  const trigger = ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: update,
    onRefresh: () => {
      measure();
      update();
    },
  });
  measure();
  update();

  const tick = (time, delta) => {
    lenis?.raf(time * 1000);
    onTick(time, Math.min(delta / 1000, 0.1));
  };
  lenis?.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  // The collection changes height as it is filtered.
  let pending;
  const resize = new ResizeObserver(() => {
    clearTimeout(pending);
    pending = setTimeout(() => ScrollTrigger.refresh(), 120);
  });
  resize.observe(document.body);

  return {
    scrollTo: (el) => (lenis ? lenis.scrollTo(el) : el.scrollIntoView()),
    pause: () => lenis?.stop(),
    resume: () => lenis?.start(),
    dispose() {
      clearTimeout(pending);
      resize.disconnect();
      gsap.ticker.remove(tick);
      trigger.kill();
      lenis?.destroy();
    },
  };
}
