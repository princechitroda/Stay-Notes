// The look of each perfume. Everything here is a picture of the perfume's NAME, not a statement of what is in the
// bottle: ingredients belong in notes.js, and only once the brand supplies them.
//   mood    a few words under the name
//   paper   the sheet its bottles stand on, on the first screen and in the shop; keep it pale, the words are dark
//   base    shows for a moment while its large picture loads
const look = (mood, paper, base) => ({ mood, paper, base });

export const THEMES = {
  Rebel: look('Red smoke and sparks', '#d9a99a', '#0d0505'),
  'Velvet Resin': look('Velvet and amber', '#cf9f86', '#1a070b'),
  'Halo Flora': look('Soft pink petals', '#eccfc9', '#3a171d'),
  'Pink Nectar': look('Sweet pink syrup', '#e9b9c1', '#2b0b1a'),
  Blackwood: look('Dark polished wood', '#c9ac91', '#0b0706'),
  'Pacific Echo': look('Deep ocean blue', '#a9c0cf', '#030d1a'),
  Shams: look('Golden sun', '#ecc98c', '#170a03'),
  'The beaches': look('Sun, sand and sea', '#e8dcc4', '#4d2430'),
  'Aqua Desire': look('Clear blue water', '#b5d6d2', '#03202a'),
  'Aqua Frost': look('Ice and cold air', '#d3e1e8', '#0a1822'),
  'Coffee crush': look('Warm roasted coffee', '#cdb296', '#120905'),
  'Eternal love': look('Deep red romance', '#d8a09b', '#1f0308'),
  Millionaire: look('Gold and city lights', '#e0c896', '#0d0904'),
  'Gentleman code': look('Fine tailored cloth', '#b9c0c8', '#0b0e14'),
  'Homme Noir': look('Black satin', '#b5b3b1', '#060607'),
  'Musky secret': look('Soft moonlit mist', '#d3cad2', '#100e16'),
  'Apple Rush': look('Crisp red apples', '#c9d4a8', '#0c1a08'),
  'Desert aura': look('Dunes at dusk', '#e3b594', '#25100f'),
  'Chill Wave': look('Cool evening waves', '#b9cdd3', '#0a2230'),
  'Intense aura': look('Glowing light', '#cdb8d6', '#0e0618'),
  'Crimson fruit': look('Ripe red fruit', '#dba3a0', '#1c0309'),
  Player: look('Night lights', '#c0bbdd', '#070614'),
};
