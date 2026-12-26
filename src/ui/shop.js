import { scents, searchScents, findScent, SIZES, DEFAULT_SCENT } from '../data/catalog.js';
import { NOTES, NOTE_KEYS } from '../data/notes.js';

const $ = (id) => document.getElementById(id);

/** Scent switcher, note selector, collection and bag drawer. */
export function createShop({ bag, onScent, onSize, onNote, onBag, scroll }) {
  const events = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
  let current = findScent(DEFAULT_SCENT);
  let size = SIZES[0];
  let note = NOTE_KEYS[0];

  function select(scent) {
    current = scent;
    $('scent-name').textContent = scent.name;
    $('scent-place').textContent = `${String(scents.indexOf(scent) + 1).padStart(2, '0')} / ${scents.length}`;
    drawNote();
    for (const s of SIZES) {
      const button = document.querySelector(`[data-hero-add="${s}"]`);
      clearTimeout(button.timer);
      button.label = undefined;
      button.textContent = `Add ${s} · ₹${scent.prices[s]}`;
    }
    for (const row of document.querySelectorAll('[data-scent]')) {
      row.toggleAttribute('data-active', row.dataset.scent === scent.name);
    }
    onScent(scent);
  }

  // Shows a perfume's notes once they have been added to the catalogue; until then only the light changes.
  function drawNote() {
    const text = NOTES[current.name]?.[note];
    $('note-text').textContent = text ?? '';
    $('note-text').hidden = !text;
  }

  /** Confirm on the button itself, and out loud for screen readers. */
  function add(name, bottle, button) {
    bag.add(name, bottle);
    $('said').textContent = `${name}, ${bottle}, added to your bag. ${bag.count()} in total.`;
    clearTimeout(button.timer);
    button.label ??= button.textContent;
    button.textContent = 'Added';
    button.timer = setTimeout(() => {
      button.textContent = button.label;
      button.label = undefined;
    }, 1100);
  }

  function drawCollection() {
    let price = 0;
    let html = '';
    for (const s of searchScents($('search').value)) {
      const p = s.prices[size];
      if (p !== price) html += `<h3 class="micro tier">₹${p} · ${size}</h3>`;
      price = p;
      html += `<div class="row" data-scent="${s.name}"${s === current ? ' data-active' : ''}>
        <button class="row__name" data-pick>${s.name}</button>
        <span class="row__price">₹${p}</span>
        <button class="micro row__add" data-add aria-label="Add ${s.name}, ${size}, to bag">+ Add</button></div>`;
    }
    $('list').innerHTML = html || '<p class="empty">No perfume by that name. Clear the search to see all.</p>';
  }

  function drawBag() {
    const count = bag.count();
    $('bag-open').textContent = `Bag (${count})`;
    $('bag-total').textContent = `₹${bag.total()}`;
    $('bag-order').href = bag.orderUrl();
    $('bag-lines').innerHTML = count
      ? bag.lines().map((l) => `<li data-name="${l.name}" data-size="${l.size}">
          <span class="line__name"><i style="background:${findScent(l.name).liquid}"></i>${l.name}</span><span class="micro">${l.size}</span>
          <span class="line__qty"><button data-step="-1" aria-label="One less ${l.name}, ${l.size}">−</button>${l.quantity}<button data-step="1" aria-label="One more ${l.name}, ${l.size}">+</button></span>
          <span>₹${l.quantity * l.price}</span></li>`).join('')
      : '<li class="empty">Your bag is empty. Add a scent to order.</li>';
    $('bag-foot').hidden = !count;
  }

  const step = (by) => select(scents[(scents.indexOf(current) + by + scents.length) % scents.length]);
  on($('scent-prev'), 'click', () => step(-1));
  on($('scent-next'), 'click', () => step(1));
  for (const b of document.querySelectorAll('[data-hero-add]')) {
    on(b, 'click', () => add(current.name, b.dataset.heroAdd, b));
  }
  for (const b of document.querySelectorAll('[data-note]')) {
    on(b, 'click', () => {
      note = b.dataset.note;
      for (const x of document.querySelectorAll('[data-note]')) x.setAttribute('aria-pressed', x === b);
      drawNote();
      onNote(note);
    });
  }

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
    const button = e.target.closest('[data-add]');
    if (button) add(name, size, button);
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
  on($('bag-open'), 'click', () => {
    drawer.showModal();
    onBag();
    scroll.pause();
  });
  on(drawer, 'close', () => scroll.resume());
  on($('bag-close'), 'click', () => drawer.close());
  on(drawer, 'click', (e) => {
    if (e.target === drawer) drawer.close();
  });
  on($('bag-lines'), 'click', (e) => {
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
  drawBag();
  select(current);
  return {
    dispose() {
      events.abort();
      unsubscribe();
    },
  };
}
