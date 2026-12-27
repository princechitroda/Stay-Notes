// Photographs of the real bottles, by exact catalogue name. To add one, put a 480 and an 840 pixel wide
// version (5:8 upright) in src/assets/photos and list it here.
const files = import.meta.glob('../assets/photos/*.webp', { eager: true, query: '?url', import: 'default' });
const photo = (name, file) => ({ name, small: files[`../assets/photos/${file}-480.webp`], large: files[`../assets/photos/${file}-840.webp`] });

export const PHOTO_SIZE = '20 ml';
export const PHOTOS = [
  photo('Aqua Desire', 'aqua-desire'),
  photo('Coffee crush', 'coffee-crush'),
  photo('Player', 'player'),
  photo('Musky secret', 'musky-secret'),
];
