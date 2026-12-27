// The real Stay Note catalogue. Names and prices are the brand's own: do not restyle or invent.
export const TIERS = [
  { ml20: 249, ml100: 1099, names: ['Rebel', 'Velvet Resin', 'Halo Flora', 'Pink Nectar', 'Blackwood', 'Pacific Echo'] },
  {
    ml20: 299,
    ml100: 1299,
    names: [
      'Shams', 'The beaches', 'Aqua Desire', 'Aqua Frost', 'Coffee crush', 'Eternal love',
      'Millionaire', 'Gentleman code', 'Homme Noir', 'Musky secret', 'Apple Rush',
    ],
  },
  { ml20: 349, ml100: 1399, names: ['Desert aura', 'Chill Wave', 'Intense aura', 'Crimson fruit', 'Player'] },
];

export const SIZES = ['20 ml', '100 ml'];
export const DEFAULT_SCENT = 'Chill Wave';

const LIQUID = { gold: '#f1dfb4', aqua: '#8fd6df' };
// Colours seen in photographs of the real bottles.
const SEEN = { Player: '#f5f1e4', 'Musky secret': '#f3e8c4', 'Coffee crush': '#efe2ae', 'Aqua Desire': '#6fc4bd' };

export const scents = TIERS.flatMap((tier) =>
  tier.names.map((name) => ({
    name,
    prices: { '20 ml': tier.ml20, '100 ml': tier.ml100 },
    liquid: SEEN[name] ?? (name.startsWith('Aqua') ? LIQUID.aqua : LIQUID.gold),
  })),
);

export const findScent = (name) => scents.find((s) => s.name === name);

export function searchScents(query) {
  const q = query.trim().toLowerCase();
  return scents.filter((s) => s.name.toLowerCase().includes(q));
}
