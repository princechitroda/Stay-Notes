# stay notes

The Stay Note fragrance site: a scroll-driven WebGL story and shop. The bottles are live 3D made entirely in code. They
stand in sets that are also built in code, then rendered once with true light simulation. Photographs and clips of the
real bottles appear in the shop.

    npm install
    npm run dev      # local preview
    npm test         # catalogue, prices, bag and order link
    npm run build    # output in dist/

- `src/data/` scents, prices and the WhatsApp number; add perfume notes in `notes.js`, photographs and clips in `photos.js`
- `src/data/themes.js` the colours of each perfume's world and the few words under its name
- `src/shop/`, `src/ui/` bag logic and interface
- `src/data/kinds.js` the quick filters above the products
- `src/scroll/` the two opening scenes, the shop that follows, and the camera and light timeline
- `src/assets/scenes/`, `src/assets/products/` the set behind each perfume, and the picture on its product box
- `tools/studio/` builds and photographs those sets: change one in `sets.py`, then follow the notes in `shoot.py`. Run it again after changing a label or a bottle too
- `src/gl/` renderer, studio lighting and 3D objects

## Publishing

`.github/workflows/publish.yml` tests and builds every push, and publishes `main` to GitHub Pages. It needs one
setting, changed once and before the first merge: Settings > Pages > Build and deployment > Source > GitHub Actions.

Add `?quality=full` or `?quality=light` to the address to pin a rendering tier while testing.
