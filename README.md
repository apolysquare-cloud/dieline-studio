# Dieline studio

A browser tool for making packaging keylines and 3D mockups: carry bags, paper cups, cup sleeves, bowls, burger boxes, cake and meal boxes, food trays, tuck cartons and box sleeves.

Pick a product, set the size and material, add a logo, see it fold in 3D, then download a PDF (1:1), SVG, DXF, 3D picture or short video.

## Run it

There is no build step. Open `index.html` in a browser, or run `npm start`. An internet connection is needed for the font and two libraries (three.js and clipper-lib) loaded from a CDN.

## Files

| File | What it does |
|---|---|
| `index.html` | Page layout and styling |
| `engine.js` | Product geometry, checks and DXF output. Add or change products and sizes in `PRODUCTS`. |
| `view.js` | 3D view. Folds the same panels the engine draws. |
| `app.js` | Editor, artwork, undo and downloads |
| `tests/geometry.js` | Checks thousands of sizes for overlaps and gaps |

## Test

```
npm install
npm test
```

## Before production

Board thickness, cup rim curl, base hem and glue laps are typical values. Cut and fold a real sample before ordering a die.
