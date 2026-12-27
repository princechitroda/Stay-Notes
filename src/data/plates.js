/**
 * The pictures behind the bottles, in two shapes, made by tools/studio: one set for each perfume, and STAGE, which the
 * second scene shares and tints. Each is a flat view through
 * the upright plane the bottles stand in, so it is measured in the 3D scene's own units: its left and lower edge, width
 * and height, from the point on the floor between the bottles. `eye` is how high the camera stood.
 */
export const PLATES = {
  wide: { left: -8.8, width: 17.6, height: 8.8, low: -2.1, eye: 2.4, pixels: [2048, 1024] },
  tall: { left: -4.8, width: 9.6, height: 14.4, low: -6, eye: 2.4, pixels: [1080, 1620] },
};
export const STAGE = 'Atelier';
export const STAGES = { wide: { ...PLATES.wide, left: -10.6, eye: 1.5 }, tall: { ...PLATES.tall, eye: 1.5 } };
export const plateFor = (width, height) => (width < height ? 'tall' : 'wide');
