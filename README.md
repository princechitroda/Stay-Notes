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
- `src/scroll/` the four acts and the camera and light timeline
- `src/gl/` renderer, studio lighting and 3D objects

## Publishing

`.github/workflows/publish.yml` tests and builds every push, and publishes `main` to GitHub Pages. It needs one
setting, changed once and before the first merge: Settings > Pages > Build and deployment > Source > GitHub Actions.

Add `?quality=full` or `?quality=light` to the address to pin a rendering tier while testing.
