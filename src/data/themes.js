// The world shown behind each perfume. Everything here is a picture of the perfume's NAME, not a statement of
// what is in the bottle: ingredients belong in notes.js, and only once the brand supplies them.
//   mood    a few words under the name
//   scene   which backdrop to paint (gl/scenery/worlds.js), and a variant of it
//   colours base (behind everything; keep it dark, the headline is pale), core and edge of the low sun, the
//           light it spills, and the scene's own detail
//   rim     light on the edges of the glass;  wash  the pale colour of its box in the shop
//   pieces  what floats round the bottles (gl/effects/drift.js), and its colours
const world = (mood, [scene, variant = 0], [base, core, edge, spill, detail], rim, wash, pieces, ...tints) => ({
  mood, scene, variant, base, core, edge, spill, detail, rim, wash, pieces, tints,
});

export const THEMES = {
  Rebel: world('Red smoke and sparks', ['bolt'], ['#0d0505', '#ff6a45', '#8e140c', '#7a1a10', '#ff4a2c'], '#ff6a48', '#f0dcd5', 'spark', '#ff7a3d', '#ffb070'),
  'Velvet Resin': world('Velvet and amber', ['cloth'], ['#1a070b', '#7a2131', '#1c050a', '#8a3a16', '#e07a52'], '#f0a052', '#eeded3', 'drop', '#e08a24', '#c9651a', '#f0a93c'),
  'Halo Flora': world('Soft pink petals', ['cloth'], ['#3a171d', '#964753', '#3f161e', '#c06a6a', '#ffc4bd'], '#ffc9c2', '#f3dfdb', 'petal', '#edb4b5', '#f3c9c6', '#e3a0a5', '#f6d6d1'),
  'Pink Nectar': world('Sweet pink syrup', ['drip'], ['#2b0b1a', '#ff9fb4', '#c43b68', '#8a2348', '#ff7ea3'], '#ff9db6', '#f5dde1', 'drop', '#ff8fae', '#ffb3c4', '#f2618c'),
  Blackwood: world('Dark polished wood', ['wood'], ['#0b0706', '#c98a52', '#4a2612', '#5e3218', '#66371d'], '#e0a566', '#e9dccd', 'leaf', '#4d5a34', '#6a5a2c', '#7d4a22'),
  'Pacific Echo': world('Deep ocean blue', ['echo'], ['#030d1a', '#8fd4ec', '#1c5f92', '#114a78', '#6cc6ee'], '#8accf0', '#dbe6ec', 'bubble', '#bfe8ff', '#8fd0f0'),
  Shams: world('Golden sun', ['sun'], ['#170a03', '#f9b552', '#d8720f', '#a34c0c', '#f29a2e'], '#ffc065', '#f5e6c8', 'spark', '#ffd27a', '#ffb347'),
  'The beaches': world('Sun, sand and sea', ['ridges', 2], ['#4d2430', '#f7b878', '#ef8a62', '#9c4a48', '#17616a'], '#ffcf96', '#e6ebdf', 'shell', '#ffe9d2', '#ffc9ae', '#fff4e6'),
  'Aqua Desire': world('Clear blue water', ['water'], ['#03202a', '#9fe6e2', '#2396a2', '#0f6674', '#58d2cf'], '#93ece6', '#d8ebe8', 'bubble', '#d2fffb', '#9ceee9'),
  'Aqua Frost': world('Ice and cold air', ['frost'], ['#0a1822', '#eaf8ff', '#86b4cf', '#3f6f8c', '#cfeeff'], '#cdeaff', '#e2eaee', 'shard', '#e6f7ff', '#bfe2f5'),
  'Coffee crush': world('Warm roasted coffee', ['veil', 1], ['#120905', '#d99a5b', '#6d3514', '#6e3a18', '#d6a879'], '#e8b27a', '#e9dbc9', 'bean', '#5a2f18', '#70401f', '#43210f'),
  'Eternal love': world('Deep red romance', ['cloth'], ['#1f0308', '#981024', '#210207', '#a32a2a', '#ff8a86'], '#ff8f86', '#f2dad6', 'petal', '#b3142b', '#8f0d20', '#cc2c3e'),
  Millionaire: world('Gold and city lights', ['bokeh'], ['#0d0904', '#f0c06a', '#c0862a', '#85560f', '#ffc759'], '#ffd27a', '#f1e6cc', 'flake', '#f0bf52', '#d99f36'),
  'Gentleman code': world('Fine tailored cloth', ['weave'], ['#0b0e14', '#a9b6c8', '#3a4658', '#4a5a72', '#5c6b82'], '#d0dbe8', '#e1e3e3', null),
  'Homme Noir': world('Black satin', ['cloth'], ['#060607', '#2b2b31', '#030304', '#55525a', '#dcdce6'], '#dadae6', '#dfdcd8', null),
  'Musky secret': world('Soft moonlit mist', ['veil'], ['#100e16', '#f1e6d8', '#a08e9c', '#54495f', '#b7a8b8'], '#e6d8e2', '#e9e1e0', null),
  'Apple Rush': world('Crisp red apples', ['bokeh', 1], ['#0c1a08', '#e4f29a', '#6fa136', '#3f6b1c', '#a5d24a'], '#d2ec8c', '#e5ebd3', 'apple', '#ffffff', '#f3ffe0'),
  'Desert aura': world('Dunes at dusk', ['ridges', 1], ['#25100f', '#f4b474', '#de6a3a', '#93402a', '#9c5230'], '#ffb27c', '#f1dfcd', 'spark', '#ffcf9a', '#ffb070'),
  'Chill Wave': world('Cool evening waves', ['ridges'], ['#0a2230', '#f4b270', '#d07f38', '#5a4334', '#185c76'], '#a9d8e8', '#dee8e8', 'bubble', '#d8f2ff', '#a9d8ea'),
  'Intense aura': world('Glowing light', ['aura'], ['#0e0618', '#ffb26b', '#a3389a', '#5a2478', '#c25cff'], '#e0a0f5', '#eadfe9', 'spark', '#ffb98a', '#d79bff'),
  'Crimson fruit': world('Ripe red fruit', ['bokeh', 1], ['#1c0309', '#ffa088', '#c01f34', '#80121f', '#f04a55'], '#ff8d82', '#f3dbd6', 'cherry', '#ffffff', '#ffe0e0'),
  Player: world('Night lights', ['bokeh', 2], ['#070614', '#ff9ad2', '#5b2fd0', '#3a2488', '#38c6ff'], '#b9a4ff', '#e2dfec', 'spark', '#6fd8ff', '#ff8ad0'),
};
