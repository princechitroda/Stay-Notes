/** Cost settings. Shaders and particles in later phases read `tier` too. */
export function getQuality() {
  const light = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  return {
    tier: light ? 'light' : 'full',
    dpr: Math.min(devicePixelRatio, light ? 1.5 : 2),
    transmissionScale: light ? 0.5 : 1,
  };
}
