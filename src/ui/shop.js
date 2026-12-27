import { scents, searchScents, findScent, SIZES, DEFAULT_SCENT } from '../data/catalog.js';
import { THEMES } from '../data/themes.js';
import { KINDS } from '../data/kinds.js';
import { pictureName } from '../data/pictures.js';
import { NOTES, NOTE_KEYS } from '../data/notes.js';
import { PHOTOS, PHOTO_SIZE } from '../data/photos.js';

const $ = (id) => document.getElementById(id);
const pictures = import.meta.glob('../assets/products/*.webp', { eager: true, query: '?url', import: 'default' });
const picture = (name, size) => pictures[`../assets/products/${pictureName(name)}-${size}.webp`];

/** Scent switcher, products, photographs and bag drawer. */
export function createShop({ bag, onScent, onDialog, scroll }) {
  const events = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
  let current = findScent(DEFAULT_SCENT);
  let kind = null; // the quick filter in use

  function select(scent) {
    current = scent;
    $('scent-name').textContent = scent.name;
    $('scent-mood').textContent = THEMES[scent.name].mood;
    for (const s of SIZES) {
      const button = document.querySelector(`[data-hero-add="${s}"]`);
      clearTimeout(button.timer);
      button.label = undefined;
      button.textContent = `Add ${s} · ₹${scent.prices[s]}`;
      button.setAttribute('aria-label', `Add ${scent.name}, ${s}, ₹${scent.prices[s]}, to bag`);
    }
    onScent(scent);
  }

  const announce = (name, bottle) => {
    // While a dialog is open, only what is inside it is read out.
    (document.querySelector('dialog[open]') ?? document.body).append($('said'));
    $('said').textContent = `${name}, ${bottle}, added to your bag. ${bag.count()} in total.`;
  };

  /** Add a bottle and confirm it on the button that was pressed. */
  function addFrom(button, name, bottle) {
    bag.add(name, bottle);
    announce(name, bottle);
    clearTimeout(button.timer);
    button.label ??= button.textContent;
    button.textContent = 'Added to bag ✓';
    button.timer = setTimeout(() => {
      button.textContent = button.label;
      button.label = undefined;
    }, 1500);
  }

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
    $('list').innerHTML = found.map(({ name }) => `<li class="card" data-scent="${name}" style="--wash:${THEMES[name].wash};--base:${THEMES[name].base}">
        <button class="card__look" data-look><img ${sources(name)} sizes="(max-width: 759px) 45vw, 300px" width="560" height="700" loading="lazy" decoding="async" alt="">
        <span class="card__name">${name}</span><small>${THEMES[name].mood}</small></button>
        <div class="sizes">${sizeCells}</div></li>`).join('')
      || '<li class="empty"><p>No perfume found.</p><button class="btn" data-clear>Show all perfumes</button></li>';
    drawControls();
  }

  /** The product on its own: a large picture, its words, both sizes and a way back to it in 3D. */
  function drawLook(name) {
    const look = $('look');
    look.dataset.scent = name;
    look.style.setProperty('--base', THEMES[name].base);
    look.innerHTML = `<img ${sources(name)} sizes="(max-width: 759px) 100vw, 460px" width="960" height="1200" alt="${name} in 100 ml and 20 ml">
      <button class="look__close" data-close aria-label="Close">✕</button>
      <div class="look__text"><h2 id="look-name">${name}</h2><p>${THEMES[name].mood}</p>${notesOf(name)}
        <div class="sizes">${sizeCells}</div>
        <button class="btn btn--gold" data-to-bag hidden></button>
        <button class="btn" data-stage>See it in 3D</button></div>`;
    drawControls();
    drawLookBag();
  }
  function drawLookBag() {
    const button = $('look').querySelector('[data-to-bag]');
    if (!button) return;
    button.hidden = !bag.count();
    button.textContent = `View bag · ₹${bag.total()}`;
  }

  function drawPhotos() {
    $('photos').innerHTML = PHOTOS.map(({ name, about, small, large, video, poster }) => {
      const price = `₹${findScent(name).prices[PHOTO_SIZE]}`;
      const picture = video
        ? `<video src="${video}" poster="${poster}" width="480" height="768" muted loop playsinline preload="none" aria-label="${about}"></video><button class="clip" data-clip></button>`
        : `<img src="${small}" srcset="${small} 480w, ${large} 840w" sizes="(max-width: 759px) 45vw, 190px" width="480" height="768" loading="lazy" decoding="async" alt="${name}, ${PHOTO_SIZE} bottle">`;
      return `<figure data-photo="${name}">
        <div class="real__frame">${picture}</div>
        <figcaption>${name}</figcaption>
        <button class="btn" data-photo-add aria-label="Add ${name}, ${PHOTO_SIZE}, ${price}, to bag">Add ${PHOTO_SIZE} · ${price}</button></figure>`;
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
          <span class="line__name"><i style="background:${findScent(l.name).liquid}"></i>${l.name}</span><span>${l.size}</span>
          ${stepper(l.name, l.size, l.quantity)}
          <span>₹${l.quantity * l.price}</span></li>`).join('')
      : '<li class="empty"><p>Your bag is empty.</p><button class="btn btn--gold" data-browse>Shop all perfumes</button></li>';
    $('bag-foot').hidden = !count;
  }

  const step = (by) => select(scents[(scents.indexOf(current) + by + scents.length) % scents.length]);
  on($('scent-prev'), 'click', () => step(-1));
  on($('scent-next'), 'click', () => step(1));
  // On a touch screen the first act can also be swiped. The outermost strip belongs to the browser's own gesture.
  let from = null;
  const hero = document.querySelector('.pane--hero');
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
  for (const b of document.querySelectorAll('[data-hero-add]')) {
    on(b, 'click', () => addFrom(b, current.name, b.dataset.heroAdd));
  }
  on($('photos'), 'click', (e) => {
    if (e.target.matches('[data-photo-add]')) addFrom(e.target, e.target.closest('[data-photo]').dataset.photo, PHOTO_SIZE);
  });
  function show(k) {
    kind = k;
    for (const b of $('kinds').children) b.setAttribute('aria-pressed', b.dataset.kind === (k ?? ''));
    drawCollection();
    // Far down a long list, a filter starts again from its first product.
    const dock = $('kinds').getBoundingClientRect().bottom + 14;
    if ($('list').getBoundingClientRect().top < dock - 1) scroll.scrollTo($('list'), { below: dock, immediate: true });
  }
  on($('search'), 'input', () => show(null)); // a search looks through every perfume
  on($('kinds'), 'click', (e) => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    $('search').value = '';
    show(b.dataset.kind || null);
  });

  const look = $('look');
  /** Add and remove, in a card or in the product view. */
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
    if (changeSize(e)) return;
    if (e.target.closest('[data-clear]')) {
      $('search').value = '';
      show(null);
      return;
    }
    const card = e.target.closest('[data-look]')?.closest('[data-scent]');
    if (!card) return;
    drawLook(card.dataset.scent);
    openDialog(look);
  });
  on(look, 'click', (e) => {
    if (changeSize(e)) return;
    if (e.target === look || e.target.closest('[data-close]')) look.close();
    else if (e.target.closest('[data-to-bag]')) {
      look.close();
      openDialog(drawer);
    } else if (e.target.closest('[data-stage]')) {
      look.close();
      select(findScent(look.dataset.scent));
      scroll.scrollTo($('halo'), { immediate: true });
      $('scent-name').focus({ preventScroll: true });
    }
  });

  const drawer = $('bag');
  function openDialog(dialog) {
    dialog.showModal();
    onDialog(dialog);
    scroll.pause();
  }
  for (const b of document.querySelectorAll('[data-bag]')) {
    on(b, 'click', () => openDialog(drawer));
  }
  for (const d of [look, drawer]) on(d, 'close', () => document.querySelector('dialog[open]') || scroll.resume());
  on($('bag-close'), 'click', () => drawer.close());
  on(drawer, 'click', (e) => {
    if (e.target === drawer) drawer.close();
  });
  on($('bag-lines'), 'click', (e) => {
    if (e.target.closest('[data-browse]')) {
      drawer.close();
      scroll.scrollTo($('collection'));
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
      scroll.scrollTo(document.querySelector(a.hash));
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
