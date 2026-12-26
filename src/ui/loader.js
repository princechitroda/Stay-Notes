import gsap from 'gsap';

/** The opening counter: 00 to 100 over a gold hairline. It eases between real loading steps. */
export function createLoader(el, { reducedMotion }) {
  const number = el.querySelector('[data-count]');
  const line = el.querySelector('[data-line]');
  const shown = { value: 0 };
  const draw = () => {
    number.textContent = String(Math.round(shown.value)).padStart(2, '0');
    line.style.scale = `${shown.value / 100} 1`;
  };
  let finishing = false;
  const move = (value, duration) => gsap.to(shown, { value, duration: reducedMotion ? 0 : duration, ease: 'power2.out', overwrite: true, onUpdate: draw, onComplete: draw });
  return {
    to: async (value, duration = 0.4) => {
      if (!finishing) await move(value, duration);
    },
    async finish() {
      finishing = true;
      await move(100, 0.15);
      await gsap.to(el, { autoAlpha: 0, duration: reducedMotion ? 0 : 0.45, ease: 'power2.inOut' });
      el.remove();
    },
  };
}
