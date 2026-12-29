# stay notes

The Stay Note fragrance site: one still first screen, then the shop. The bottles on the first screen are live 3D made
entirely in code. Every other picture of them is built in code too, then rendered once with true light simulation.
Photographs and clips of the real bottles follow the shop.

    npm install
    npm run dev      # local preview
    npm test         # catalogue, prices, bag and order link
    npm run build    # output in dist/

- `src/data/` scents, prices and the WhatsApp number; add perfume notes in `notes.js`, photographs and clips in `photos.js`
- `src/data/themes.js` the paper each perfume stands on and the few words under its name
- `src/shop/`, `src/ui/` bag logic and interface
- `src/data/kinds.js` the quick filters above the products
- `src/assets/products/` each perfume on paper (the shop) and in a set of its own (its large picture); `src/assets/backdrop/` the empty paper behind the 3D
- `tools/studio/` builds and photographs those pictures: change a set in `sets.py`, then follow the notes in `shoot.py`. Run it again after changing a label or a bottle too
- `src/gl/` renderer, studio lighting and 3D objects

## Publishing

`.github/workflows/publish.yml` tests and builds every push, and publishes `main` to GitHub Pages. It needs one
setting, changed once and before the first merge: Settings > Pages > Build and deployment > Source > GitHub Actions.

Add `?quality=full` or `?quality=light` to the address to pin a rendering tier while testing.
