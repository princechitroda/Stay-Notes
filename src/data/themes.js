// The world shown behind each perfume. Everything here is a picture of the perfume's NAME, not a statement of
// what is in the bottle: ingredients belong in notes.js, and only once the brand supplies them. The sets themselves
// are pictures (src/assets/scenes, src/assets/products), built and photographed by tools/studio.
//   mood    a few words under the name
//   base    the darkest colour of the set; keep it dark, the headline is pale
//   edge, spill    smoke and light in the second scene;  rim  light on the edges of the glass
//   wash    the pale colour of its box in the shop
//   shade   how far the set darkens under the copy: bright sets need up to 1, lights behind the headline a little more
const world = (mood, [base, edge, spill, rim], wash, shade = 0) => ({ mood, base, edge, spill, rim, wash, shade });

export const THEMES = {
  Rebel: world('Red smoke and sparks', ['#0d0505', '#8e140c', '#7a1a10', '#ff6a48'], '#f0dcd5'),
  'Velvet Resin': world('Velvet and amber', ['#1a070b', '#1c050a', '#8a3a16', '#f0a052'], '#eeded3'),
  'Halo Flora': world('Soft pink petals', ['#3a171d', '#3f161e', '#c06a6a', '#ffc9c2'], '#f3dfdb', 0.9),
  'Pink Nectar': world('Sweet pink syrup', ['#2b0b1a', '#c43b68', '#8a2348', '#ff9db6'], '#f5dde1', 0.75),
  Blackwood: world('Dark polished wood', ['#0b0706', '#4a2612', '#5e3218', '#e0a566'], '#e9dccd'),
  'Pacific Echo': world('Deep ocean blue', ['#030d1a', '#1c5f92', '#114a78', '#8accf0'], '#dbe6ec', 0.75),
  Shams: world('Golden sun', ['#170a03', '#d8720f', '#a34c0c', '#ffc065'], '#f5e6c8', 0.9),
  'The beaches': world('Sun, sand and sea', ['#4d2430', '#ef8a62', '#9c4a48', '#ffcf96'], '#e6ebdf', 1),
  'Aqua Desire': world('Clear blue water', ['#03202a', '#2396a2', '#0f6674', '#93ece6'], '#d8ebe8', 0.65),
  'Aqua Frost': world('Ice and cold air', ['#0a1822', '#86b4cf', '#3f6f8c', '#cdeaff'], '#e2eaee', 0.75),
  'Coffee crush': world('Warm roasted coffee', ['#120905', '#6d3514', '#6e3a18', '#e8b27a'], '#e9dbc9'),
  'Eternal love': world('Deep red romance', ['#1f0308', '#210207', '#a32a2a', '#ff8f86'], '#f2dad6', 0.5),
  Millionaire: world('Gold and city lights', ['#0d0904', '#c0862a', '#85560f', '#ffd27a'], '#f1e6cc', 0.8),
  'Gentleman code': world('Fine tailored cloth', ['#0b0e14', '#3a4658', '#4a5a72', '#d0dbe8'], '#e1e3e3', 0.2),
  'Homme Noir': world('Black satin', ['#060607', '#030304', '#55525a', '#dadae6'], '#dfdcd8', 0.65),
  'Musky secret': world('Soft moonlit mist', ['#100e16', '#a08e9c', '#54495f', '#e6d8e2'], '#e9e1e0', 0.4),
  'Apple Rush': world('Crisp red apples', ['#0c1a08', '#6fa136', '#3f6b1c', '#d2ec8c'], '#e5ebd3', 0.65),
  'Desert aura': world('Dunes at dusk', ['#25100f', '#de6a3a', '#93402a', '#ffb27c'], '#f1dfcd', 0.65),
  'Chill Wave': world('Cool evening waves', ['#0a2230', '#d07f38', '#5a4334', '#a9d8e8'], '#dee8e8', 0.3),
  'Intense aura': world('Glowing light', ['#0e0618', '#a3389a', '#5a2478', '#e0a0f5'], '#eadfe9'),
  'Crimson fruit': world('Ripe red fruit', ['#1c0309', '#c01f34', '#80121f', '#ff8d82'], '#f3dbd6', 0.2),
  Player: world('Night lights', ['#070614', '#5b2fd0', '#3a2488', '#b9a4ff'], '#e2dfec', 0.8),
};
