# stay notes

The Stay Note fragrance site: a scroll-driven WebGL story and shop. All visuals are made in code.

    npm install
    npm run dev      # local preview
    npm test         # catalogue, prices, bag and order link
    npm run build    # output in dist/

- `src/data/` scents, prices and the WhatsApp number; add perfume notes in `notes.js`
- `src/shop/`, `src/ui/` bag logic and interface
- `src/scroll/` the five acts and the camera and light timeline
- `src/gl/` renderer, studio lighting and 3D objects

## Publishing

`.github/workflows/publish.yml` tests and builds every push, and publishes `main` to GitHub Pages. It needs one
setting, changed once and before the first merge: Settings > Pages > Build and deployment > Source > GitHub Actions.

Add `?quality=full` or `?quality=light` to the address to pin a rendering tier while testing.
