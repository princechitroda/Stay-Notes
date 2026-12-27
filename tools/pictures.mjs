// Takes the product pictures in src/assets/products from the site's own 3D first screen. Run it again after changing
// a theme, a label or a bottle. It needs Playwright, which the site itself does not:
//   npm run build && npx vite preview --port 4179
//   node tools/pictures.mjs http://localhost:4179/ ["Perfume name" ...]
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { scents } from '../src/data/catalog.js';
import { pictureName } from '../src/data/pictures.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const [url, ...names] = process.argv.slice(2);
const wanted = names.length ? names : scents.map((s) => s.name);
const out = new URL('../src/assets/products/', import.meta.url);
const WIDTHS = { small: 560, large: 960 };
const VIEW = { width: 750, height: 940 };
const CROP = { x: 135, y: 142, width: 480, height: 600 }; // the bottles, with a little floor below them

// Only the canvas is seen. The header and headline stay in the layout, where they mark the room the bottles may fill.
const BARE = `
  body *:not(#stage) { visibility: hidden !important; }
  .head { inset: -40px 0 auto !important; height: 60px; }
  .pane--hero h1 { position: absolute; top: calc(100svh - 26px); flex: none !important; }
  .hero__buy { position: absolute; top: 110svh; }
`;

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 2, reducedMotion: 'reduce' });
page.setDefaultTimeout(90000);
// Pictures are resized elsewhere, so that the scene being drawn does not hold that up.
const press = await chromium.launch();
const desk = await press.newPage();
await page.goto(`${url}?quality=full`);
await page.waitForSelector('#loader', { state: 'detached' });
await page.addStyleTag({ content: BARE });
await page.setViewportSize({ ...VIEW, height: VIEW.height + 1 }); // measures the room again
await page.setViewportSize(VIEW);
await page.waitForTimeout(4000);
const frames = (n) => page.evaluate((left) => new Promise((done) => {
  const next = () => (left-- ? requestAnimationFrame(next) : done());
  next();
}), n);

for (const name of wanted) {
  await page.evaluate((n) => {
    while (document.getElementById('scent-name').textContent !== n) document.getElementById('scent-next').click();
  }, name);
  await frames(7);
  const shot = (await page.screenshot({ clip: CROP })).toString('base64');
  for (const [size, width] of Object.entries(WIDTHS)) {
    const webp = await desk.evaluate(async ([data, w]) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = Object.assign(document.createElement('canvas'), { width: w, height: (w * 5) / 4 });
      const g = canvas.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.8).split(',')[1];
    }, [shot, width]);
    await writeFile(new URL(`${pictureName(name)}-${size}.webp`, out), Buffer.from(webp, 'base64'));
  }
  console.log(name);
}
await Promise.all([browser.close(), press.close()]);
