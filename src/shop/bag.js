import { findScent } from '../data/catalog.js';
import { whatsappMessage } from '../data/brand.js';

// One line per scent and size. Prices always come from the catalogue.
export function createBag() {
  const quantities = new Map();
  const listeners = new Set();
  const key = (name, size) => `${name} ${size}`;

  function change(name, size, by) {
    const price = findScent(name)?.prices[size];
    if (!price) throw new Error(`Unknown item: ${name} ${size}`);
    const k = key(name, size);
    const quantity = (quantities.get(k)?.quantity ?? 0) + by;
    if (quantity > 0) quantities.set(k, { name, size, price, quantity });
    else quantities.delete(k);
    listeners.forEach((fn) => fn(bag));
  }

  const bag = {
    add: (name, size) => change(name, size, 1),
    remove: (name, size) => change(name, size, -1),
    quantity: (name, size) => quantities.get(key(name, size))?.quantity ?? 0,
    lines: () => [...quantities.values()],
    count: () => bag.lines().reduce((n, l) => n + l.quantity, 0),
    total: () => bag.lines().reduce((n, l) => n + l.quantity * l.price, 0),
    orderText: () =>
      `Hi Stay Note, I want to order:${bag.lines().map((l) => `\n${l.name} ${l.size} x ${l.quantity}`).join('')}\nTotal ₹${bag.total()}`,
    orderUrl: () => whatsappMessage(bag.orderText()),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return bag;
}
