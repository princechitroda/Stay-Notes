# stay notes

The Stay Note fragrance site: a scroll-driven WebGL story and shop. The 3D is made entirely in code; photographs and
clips of the bottles appear in the shop.

    npm install
    npm run dev      # local preview
    npm test         # catalogue, prices, bag and order link
    npm run build    # output in dist/

- `src/data/` scents, prices and the WhatsApp number; add perfume notes in `notes.js`, photographs and clips in `photos.js`
- `src/data/themes.js` the world shown behind each perfume: its colours, scene, floating pieces and the few words under its name
- `src/shop/`, `src/ui/` bag logic and interface
- `src/data/kinds.js` the quick filters above the products
- `src/scroll/` the two opening scenes, the shop that follows, and the camera and light timeline
- `src/assets/products/` the picture on each product box, taken from the site's own 3D: run `tools/pictures.mjs` again after changing a theme, a label or a bottle
- `src/gl/` renderer, studio lighting and 3D objects

## Publishing

`.github/workflows/publish.yml` tests and builds every push, and publishes `main` to GitHub Pages. It needs one
setting, changed once and before the first merge: Settings > Pages > Build and deployment > Source > GitHub Actions.

Add `?quality=full` or `?quality=light` to the address to pin a rendering tier while testing.
