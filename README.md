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

GitHub Pages must publish the built `dist/` folder, not the repository root.

Add `?quality=full` or `?quality=light` to the address to pin a rendering tier while testing.
