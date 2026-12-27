// Photographs and clips of the real bottles, by exact catalogue name, in the order shown.
// Photograph: a 480 and an 840 pixel wide version, 5:8 upright, in src/assets/photos.
// Clip: a silent .mp4 in src/assets/videos and a still from it, same name, as .webp in src/assets/photos.
const files = import.meta.glob(['../assets/photos/*.webp', '../assets/videos/*.mp4'], { eager: true, query: '?url', import: 'default' });
const photo = (name, file) => ({ name, small: files[`../assets/photos/${file}-480.webp`], large: files[`../assets/photos/${file}-840.webp`] });
const clip = (name, file, about) => ({ name, about, video: files[`../assets/videos/${file}.mp4`], poster: files[`../assets/photos/${file}.webp`] });

export const PHOTO_SIZE = '20 ml';
export const PHOTOS = [
  clip('Chill Wave', 'chill-wave', 'Chill Wave among fruit and basil'),
  clip('Aqua Desire', 'aqua-desire-making', 'Aqua Desire being filled and labelled by hand'),
  photo('Coffee crush', 'coffee-crush'),
  photo('Player', 'player'),
  clip('Musky secret', 'musky-secret-making', 'Two bottles of Musky secret being capped by hand'),
  photo('Aqua Desire', 'aqua-desire'),
];
