import { scents, searchScents, findScent, SIZES, DEFAULT_SCENT } from '../data/catalog.js';
import { THEMES } from '../data/themes.js';
import { NOTES, NOTE_KEYS } from '../data/notes.js';
import { PHOTOS, PHOTO_SIZE } from '../data/photos.js';

const $ = (id) => document.getElementById(id);

/** Scent switcher, collection, photographs and bag drawer. */
export function createShop({ bag, onScent, onSize, onBag, scroll }) {
  const events = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
  let current = findScent(DEFAULT_SCENT);
  let size = SIZES[0];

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
    for (const row of document.querySelectorAll('[data-scent]')) {
      row.toggleAttribute('data-active', row.dataset.scent === scent.name);
    }
    onScent(scent);
  }

  const announce = (name, bottle) => {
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

  /** A row offers "Add" until the perfume is in the bag, and then its quantity. */
  function rowControl(name) {
    const quantity = bag.quantity(name, size);
    return quantity ? stepper(name, size, quantity) : `<button class="btn" data-step="1" data-add aria-label="Add ${name}, ${size}, to bag">Add</button>`;
  }

  /** Redraw the controls in the list, keeping the keyboard where it was. */
  function drawControls() {
    for (const cell of document.querySelectorAll('.row__buy')) {
      const html = rowControl(cell.closest('[data-scent]').dataset.scent);
      if (cell.source === html) continue;
      const by = cell.contains(document.activeElement) && document.activeElement.dataset.step;
      cell.source = html;
      cell.innerHTML = html;
      if (by) (cell.querySelector(`[data-step="${by}"]`) ?? cell.querySelector('button')).focus();
    }
  }

  /** Shown under a perfume once its notes have been added. */
  const notesOf = (name) =>
    NOTES[name] ? `<p class="row__notes">${NOTE_KEYS.map((key) => `<b>${key}</b> ${NOTES[name][key]}`).join(' · ')}</p>` : '';

  function drawCollection() {
    let price = 0;
    let html = '';
    for (const s of searchScents($('search').value)) {
      const p = s.prices[size];
      if (p !== price) html += `<h3 class="micro tier">₹${p} · ${size}</h3>`;
      price = p;
      html += `<div class="row" data-scent="${s.name}"${s === current ? ' data-active' : ''}>
        <button class="row__name" data-pick>${s.name}<small>${THEMES[s.name].mood}</small></button>
        <span class="row__price">₹${p}</span>
        <span class="row__buy"></span>${notesOf(s.name)}</div>`;
    }
    $('list').innerHTML = html || '<p class="empty">No perfume by that name. Clear the search to see all.</p>';
    drawControls();
  }

  function drawPhotos() {
    $('photos').innerHTML = PHOTOS.map(({ name, about, small, large, video, poster }) => {
      const price = `₹${findScent(name).prices[PHOTO_SIZE]}`;
      const picture = video
        ? `<video src="${video}" poster="${poster}" width="480" height="768" muted loop playsinline preload="none" aria-label="${about}"></video><button class="clip" data-clip></button>`
        : `<img src="${small}" srcset="${small} 480w, ${large} 840w" sizes="(max-width: 759px) 45vw, 25vw" width="480" height="768" loading="lazy" decoding="async" alt="${name}, ${PHOTO_SIZE} bottle">`;
      return `<figure data-scent="${name}">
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
    const { scent } = e.target.closest('[data-scent]')?.dataset ?? {};
    if (!scent || e.target.closest('[data-clip]')) return;
    if (e.target.matches('[data-photo-add]')) addFrom(e.target, scent, PHOTO_SIZE);
    select(findScent(scent));
  });
  on($('search'), 'input', drawCollection);
  for (const b of document.querySelectorAll('[data-size-pick]')) {
    on(b, 'click', () => {
      size = b.dataset.sizePick;
      onSize(size);
      for (const x of document.querySelectorAll('[data-size-pick]')) x.setAttribute('aria-pressed', x === b);
      drawCollection();
    });
  }
  on($('list'), 'click', (e) => {
    const name = e.target.closest('[data-scent]')?.dataset.scent;
    if (!name) return;
    const by = e.target.dataset.step;
    if (by === '1') {
      bag.add(name, size);
      announce(name, size);
    } else if (by) bag.remove(name, size);
    select(findScent(name));
  });
  on($('list'), 'pointerover', (e) => {
    const name = e.target.closest('[data-scent]')?.dataset.scent;
    if (e.pointerType === 'mouse' && name && name !== current.name) select(findScent(name));
  });

  on($('list'), 'focusin', (e) => {
    const name = e.target.closest('[data-scent]')?.dataset.scent;
    if (name && name !== current.name && e.target.matches(':focus-visible')) select(findScent(name));
  });

  const drawer = $('bag');
  for (const b of document.querySelectorAll('[data-bag]')) {
    on(b, 'click', () => {
      drawer.showModal();
      onBag();
      scroll.pause();
    });
  }
  on(drawer, 'close', () => scroll.resume());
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
