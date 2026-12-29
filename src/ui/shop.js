import { scents, searchScents, findScent, SIZES, DEFAULT_SCENT } from '../data/catalog.js';
import { THEMES } from '../data/themes.js';
import { KINDS } from '../data/kinds.js';
import { pictureName } from '../data/pictures.js';
import { NOTES, NOTE_KEYS } from '../data/notes.js';
import { PHOTOS, PHOTO_SIZE } from '../data/photos.js';

const $ = (id) => document.getElementById(id);
const pictures = import.meta.glob('../assets/products/*.webp', { eager: true, query: '?url', import: 'default' });
/** A perfume's picture: 'paper' for the shop, 'small' or 'large' for its full scene. */
export const picture = (name, size) => pictures[`../assets/products/${pictureName(name)}-${size}.webp`];

/** Perfume switcher, products, photographs and bag drawer. */
export function createShop({ bag, onScent, onDialog, scrollTo }) {
  const events = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
  let current = findScent(DEFAULT_SCENT);
  let kind = null; // the quick filter in use

  const lowest = (name) => Math.min(...Object.values(findScent(name).prices));

  function select(scent) {
    current = scent;
    $('scent-name').textContent = scent.name;
    $('scent-mood').textContent = THEMES[scent.name].mood;
    $('scent-look').textContent = `View ${scent.name} · from ₹${lowest(scent.name)}`;
    onScent(scent);
  }

  const announce = (name, bottle) => {
    // While a dialog is open, only what is inside it is read out.
    (document.querySelector('dialog[open]') ?? document.body).append($('said'));
    $('said').textContent = `${name}, ${bottle}, added to your bag. ${bag.count()} in total.`;
  };

  const stepper = (name, bottle, quantity) => `<span class="qty">
    <button data-step="-1" aria-label="One less ${name}, ${bottle}">−</button><b>${quantity}</b><button data-step="1" aria-label="One more ${name}, ${bottle}">+</button></span>`;

  /** Each size offers "Add" until it is in the bag, and then its quantity. */
  function sizeControl(name, bottle) {
    const quantity = bag.quantity(name, bottle);
    const price = findScent(name).prices[bottle];
    return quantity
      ? `<span class="qty"><button data-step="-1" aria-label="One less ${name}, ${bottle}">−</button><span><b>${quantity}</b> × ${bottle}</span><button data-step="1" aria-label="One more ${name}, ${bottle}">+</button></span>`
      : `<button class="add" data-step="1" aria-label="Add ${name}, ${bottle}, ₹${price}, to bag"><span>${bottle}</span><b>₹${price}</b><i>Add</i></button>`;
  }
  const sizeCells = SIZES.map((bottle) => `<div data-size="${bottle}"></div>`).join('');

  /** Redraw the controls that changed, keeping the keyboard where it was. */
  function drawControls() {
    for (const card of document.querySelectorAll('.card')) {
      const { scent } = card.dataset;
      const inBag = SIZES.reduce((n, bottle) => n + bag.quantity(scent, bottle), 0);
      card.querySelector('.card__price').textContent = inBag ? `${inBag} in your bag` : `From ₹${lowest(scent)}`;
      card.toggleAttribute('data-in-bag', inBag > 0);
    }
    for (const cell of document.querySelectorAll('[data-scent] [data-size]')) {
      const html = sizeControl(cell.closest('[data-scent]').dataset.scent, cell.dataset.size);
      if (cell.source === html) continue;
      const by = cell.contains(document.activeElement) && document.activeElement.dataset.step;
      cell.source = html;
      cell.innerHTML = html;
      if (by) (cell.querySelector(`[data-step="${by}"]`) ?? cell.querySelector('button')).focus({ preventScroll: true });
    }
  }

  /** Shown with a perfume once its notes have been added. */
  const notesOf = (name) =>
    NOTES[name] ? `<p class="notes">${NOTE_KEYS.map((key) => `<b>${key}</b> ${NOTES[name][key]}`).join(' · ')}</p>` : '';

  const sources = (name) => `src="${picture(name, 'small')}" srcset="${picture(name, 'small')} 560w, ${picture(name, 'large')} 960w"`;

  function drawKinds() {
    $('kinds').innerHTML = [null, ...Object.keys(KINDS)]
      .map((k) => `<button data-kind="${k ?? ''}" aria-pressed="${k === kind}">${k ?? 'All'}</button>`).join('');
  }

  function drawCollection() {
    const found = searchScents($('search').value).filter((s) => !kind || KINDS[kind].includes(s.name));
    $('list').innerHTML = found.map(({ name }) => `<li class="card" data-scent="${name}" style="--paper:${THEMES[name].paper}">
        <button data-look><img src="${picture(name, 'paper')}" width="640" height="800" loading="lazy" decoding="async" alt="">
        <span class="card__name">${name}</span><small>${THEMES[name].mood}</small><span class="card__price"></span><i aria-hidden="true"></i></button></li>`).join('')
      || '<li class="empty"><p>No perfume found.</p><button class="btn" data-clear>Show all perfumes</button></li>';
    drawControls();
  }

  /** The product on its own: its full scene, a few words, and both sizes. */
  function drawLook(name) {
    const look = $('look');
    look.dataset.scent = name;
    look.style.setProperty('--base', THEMES[name].base);
    look.innerHTML = `<img ${sources(name)} sizes="(max-width: 759px) 100vw, 460px" width="960" height="1200" alt="${name} in 100 ml and 20 ml">
      <button class="look__close" data-close aria-label="Close">✕</button>
      <div class="look__text"><h2 id="look-name">${name}</h2><p>${THEMES[name].mood}</p>${notesOf(name)}
        <div class="sizes">${sizeCells}</div>
        <button class="btn btn--main" data-to-bag hidden></button></div>`;
    drawControls();
    drawLookBag();
    openDialog(look);
  }
  function drawLookBag() {
    const button = $('look').querySelector('[data-to-bag]');
    if (!button) return;
    button.hidden = !bag.count();
    button.textContent = `View bag · ₹${bag.total()}`;
  }

  function drawPhotos() {
    $('photos').innerHTML = PHOTOS.map(({ name, about, small, large, video, poster }) => {
      const shown = video
        ? `<video src="${video}" poster="${poster}" width="480" height="768" muted loop playsinline preload="none" aria-label="${about}"></video><button class="clip" data-clip></button>`
        : `<img src="${small}" srcset="${small} 480w, ${large} 840w" sizes="(max-width: 759px) 60vw, 200px" width="480" height="768" loading="lazy" decoding="async" alt="${name}, ${PHOTO_SIZE} bottle">`;
      return `<figure><div class="real__frame">${shown}</div><figcaption><button class="link" data-see="${name}">${name}</button></figcaption></figure>`;
    }).join('');
  }

  function drawBag() {
    const count = bag.count();
    $('bag-open').textContent = `Bag (${count})`;
    $('bag-open').toggleAttribute('data-full', count > 0);
    $('bar').hidden = !count;
    $('bar-text').textContent = `${count} ${count === 1 ? 'item' : 'items'} · ₹${bag.total()}`;
    drawControls();
    drawLookBag();
    $('bag-total').textContent = `₹${bag.total()}`;
    $('bag-order').href = bag.orderUrl();
    $('bag-lines').innerHTML = count
      ? bag.lines().map((l) => `<li data-name="${l.name}" data-size="${l.size}">
          <span class="line__name">${l.name}</span><span>${l.size}</span>
          ${stepper(l.name, l.size, l.quantity)}
          <span>₹${l.quantity * l.price}</span></li>`).join('')
      : '<li class="empty"><p>Your bag is empty.</p><button class="btn btn--main" data-browse>Shop all perfumes</button></li>';
    $('bag-foot').hidden = !count;
  }

  const step = (by) => select(scents[(scents.indexOf(current) + by + scents.length) % scents.length]);
  on($('scent-prev'), 'click', () => step(-1));
  on($('scent-next'), 'click', () => step(1));
  // On a touch screen the first screen can also be swiped. The outermost strip belongs to the browser's own gesture.
  let from = null;
  const hero = document.querySelector('.hero');
  on(hero, 'touchstart', (e) => {
    const { clientX: x, clientY: y } = e.touches[0];
    from = e.touches.length === 1 && x > 24 && x < innerWidth - 24 ? { x, y } : null;
  });
  on(hero, 'touchend', (e) => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    from = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.8 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });
  on($('scent-look'), 'click', () => drawLook(current.name));
  on($('photos'), 'click', (e) => {
    const { see } = e.target.dataset;
    if (see) drawLook(see);
  });
  function show(k) {
    kind = k;
    for (const b of $('kinds').children) b.setAttribute('aria-pressed', b.dataset.kind === (k ?? ''));
    drawCollection();
    // Far down a long list, a filter starts again from its first product.
    const dock = $('kinds').getBoundingClientRect().bottom + 20;
    if ($('list').getBoundingClientRect().top < dock - 1) scrollTo($('list'), { below: dock, immediate: true });
  }
  on($('search'), 'input', () => show(null)); // a search looks through every perfume
  on($('kinds'), 'click', (e) => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    $('search').value = '';
    show(b.dataset.kind || null);
  });

  const look = $('look');
  /** Add and remove, in the product view. */
  function changeSize(e) {
    const button = e.target.closest('[data-step]');
    if (!button) return false;
    const name = button.closest('[data-scent]').dataset.scent;
    const { size } = button.closest('[data-size]').dataset;
    if (button.dataset.step === '1') {
      bag.add(name, size);
      announce(name, size);
    } else bag.remove(name, size);
    return true;
  }
  on($('list'), 'click', (e) => {
    if (e.target.closest('[data-clear]')) {
      $('search').value = '';
      show(null);
      return;
    }
    const card = e.target.closest('[data-look]')?.closest('[data-scent]');
    if (card) drawLook(card.dataset.scent);
  });
  on(look, 'click', (e) => {
    if (changeSize(e)) return;
    if (e.target === look || e.target.closest('[data-close]')) look.close();
    else if (e.target.closest('[data-to-bag]')) {
      look.close();
      openDialog(drawer);
    }
  });

  const drawer = $('bag');
  function openDialog(dialog) {
    dialog.showModal();
    onDialog(dialog);
  }
  for (const b of document.querySelectorAll('[data-bag]')) {
    on(b, 'click', () => openDialog(drawer));
  }
  on($('bag-close'), 'click', () => drawer.close());
  on(drawer, 'click', (e) => {
    if (e.target === drawer) drawer.close();
  });
  on($('bag-lines'), 'click', (e) => {
    if (e.target.closest('[data-browse]')) {
      drawer.close();
      scrollTo($('collection'));
      return;
    }
    const by = e.target.dataset.step;
    if (!by) return;
    const { name, size: lineSize } = e.target.closest('li').dataset;
    const { length } = bag.lines();
    if (by === '1') bag.add(name, lineSize);
    else bag.remove(name, lineSize);
    // Redrawing the lines drops keyboard focus: put it back.
    const line = [...$('bag-lines').children].find((l) => l.dataset.name === name && l.dataset.size === lineSize);
    (bag.lines().length < length ? $('bag-close') : line.querySelector(`[data-step="${by}"]`)).focus();
  });

  for (const a of document.querySelectorAll('a[href^="#"]')) {
    on(a, 'click', (e) => {
      e.preventDefault();
      scrollTo(document.querySelector(a.hash));
    });
  }

  const unsubscribe = bag.subscribe(drawBag);
  drawKinds();
  drawCollection();
  drawPhotos();
  drawBag();
  select(current);
  return {
    dispose() {
      events.abort();
      unsubscribe();
    },
  };
}
