import gsap from 'gsap';

const MAGNETS = '.head a, .head button, .pill button, .line-button, .row__add, .segment button, .foot a, .bag button, .bag__order';
const CONTROLS = `${MAGNETS}, .row__name`;

/** A gold ring that trails the real cursor and leans towards controls. Only for a mouse, and only with motion on. */
export function createCursor({ reducedMotion }) {
  if (reducedMotion || !matchMedia('(hover: hover) and (pointer: fine)').matches) return { raise() {}, dispose() {} };
  const events = new AbortController();
  const ring = document.createElement('div');
  ring.className = 'ring';
  ring.setAttribute('aria-hidden', 'true');
  // The top layer keeps the ring above the open bag as well.
  ring.popover = 'manual';
  document.body.append(ring);
  ring.showPopover();

  const at = { x: -100, y: -100, tx: -100, ty: -100, scale: 1, seen: false };
  let magnet = null;
  let hovering = false;

  const release = () => {
    if (magnet) gsap.to(magnet, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.5)', overwrite: true, clearProps: 'transform' });
    magnet = null;
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const control = e.target.closest?.(CONTROLS);
    hovering = !!control;
    const next = control?.matches(MAGNETS) ? control : null;
    if (next !== magnet) {
      release();
      magnet = next;
    }
    at.tx = e.clientX;
    at.ty = e.clientY;
    if (magnet) {
      const box = magnet.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height / 2);
      gsap.to(magnet, { x: dx * 0.16, y: dy * 0.22, duration: 0.4, ease: 'power3.out', overwrite: true });
      at.tx -= dx * 0.35;
      at.ty -= dy * 0.35;
    }
    if (!at.seen) Object.assign(at, { seen: true, x: at.tx, y: at.ty });
    ring.dataset.on = '';
  }, { passive: true, signal: events.signal });
  document.documentElement.addEventListener('pointerleave', () => {
    delete ring.dataset.on;
    release();
  }, { signal: events.signal });

  const tick = (_, delta) => {
    const ease = 1 - Math.exp(-delta / 90);
    at.x += (at.tx - at.x) * ease;
    at.y += (at.ty - at.y) * ease;
    at.scale += ((hovering ? 1.5 : 1) - at.scale) * ease;
    ring.style.transform = `translate3d(${at.x}px, ${at.y}px, 0) scale(${at.scale})`;
  };
  gsap.ticker.add(tick);
  return {
    /** Put the ring back on top after a dialog opens. */
    raise() {
      ring.hidePopover();
      ring.showPopover();
    },
    dispose() {
      events.abort();
      gsap.ticker.remove(tick);
      ring.remove();
    },
  };
}
