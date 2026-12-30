# Dieline studio

A browser tool for making packaging keylines and 3D mockups. 133 ready templates across 32 product types: bags, pouches, cups, lids, carriers, bowls and containers, food boxes, gift boxes, labels, tape, mailers and moulded bagasse items.

Live: https://apolysquare-cloud.github.io/dieline-studio/

Pick a product, set the size and material, add a logo, see it fold in 3D, then download a PDF (1:1), SVG, DXF, 3D picture or short video.

## Run it

There is no build step. Open `index.html` in a browser, or run `npm start`. An internet connection is needed for the font and two libraries (three.js and clipper-lib) loaded from a CDN.

## Files

| File | What it does |
|---|---|
| `index.html` | Page layout and styling |
| `engine.js` | Geometry, checks and DXF output, plus the first nine products |
| `shapes.js` | The other products: containers, mailers, wedges, pouches, moulded items |
| `catalog.js` | The ready templates. Add or change a template's size and colour here. |
| `view.js` | 3D view. Folds the same panels the engine draws. |
| `app.js` | Editor, artwork, undo and downloads |
| `tests/geometry.js` | Checks thousands of sizes for overlaps and gaps |

## Test

```
npm install
npm test
```

## Before production

Keylines are original drawings of standard constructions. Templates marked `typical` use a usual trade size, because the shop page gives none. Board thickness, cup rim curl, base hem and glue laps are typical values. Cut and fold a real sample before ordering a die.
