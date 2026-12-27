// Saves every perfume's labels, exactly as the site prints them, for the photographed bottles. It needs Playwright,
// which the site itself does not:
//   npx vite --port 5190
//   node tools/studio/labels.mjs http://localhost:5190/
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { scents } from '../../src/data/catalog.js';
import { pictureName } from '../../src/data/pictures.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = new URL('./labels/', import.meta.url);
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(process.argv[2]);

const pictures = await page.evaluate(async (names) => {
  const { createLabel20, createLabel100 } = await import('/src/gl/bottles/labels.js');
  const { loadPrintFonts } = await import('/src/gl/lib/print.js');
  await loadPrintFonts();
  const files = {};
  const save = (name, canvas) => (files[name] = canvas.toDataURL('image/png').split(',')[1]);
  for (const [size, label] of [['20', createLabel20(2)], ['100', createLabel100()]]) {
    label.print();
    const art = label.map.image;
    save(`${size}-finish`, label.finishMap.image);
    const { x, y, z, w } = label.uniforms.uNameBox.value;
    for (const [name, file] of names) {
      label.setName(name);
      const mask = label.uniforms.uNameNext.value.image;
      const ink = Object.assign(document.createElement('canvas'), { width: mask.width, height: mask.height });
      const g = ink.getContext('2d');
      g.drawImage(mask, 0, 0);
      const pixels = g.getImageData(0, 0, ink.width, ink.height);
      for (let i = 0; i < pixels.data.length; i += 4) pixels.data.set([20, 16, 12, pixels.data[i]], i);
      g.putImageData(pixels, 0, 0);
      const whole = Object.assign(document.createElement('canvas'), { width: art.width, height: art.height });
      const c = whole.getContext('2d');
      c.drawImage(art, 0, 0);
      c.drawImage(ink, x * art.width, (1 - y - w) * art.height, z * art.width, w * art.height);
      save(`${size}-${file}`, whole);
    }
  }
  return files;
}, scents.map(({ name }) => [name, pictureName(name)]));
for (const [name, data] of Object.entries(pictures)) await writeFile(new URL(`${name}.png`, out), Buffer.from(data, 'base64'));
console.log(`${Object.keys(pictures).length} labels`);
await browser.close();
