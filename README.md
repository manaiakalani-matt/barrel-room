# The Barrel Room

A visual library of my dart barrels. Every barrel is drawn to one true scale from its published length and maximum diameter, so a 43 mm barrel really does look shorter than a 53 mm one. On a phone the rack is life size.

**Keep this repository private.** It contains manufacturers' product photos. See [Photos](#photos).

## What it does

- **Rack:** every barrel against one millimetre ruler. Search, filter by brand, weight, shape, balance, grip, finish, points, tungsten, length and diameter, and sort nine ways.
- **Dart page:** drag a caliper along the barrel, see its width profile, full specs, every weight it is sold in, its closest matches in the collection, photos, my notes, and where each figure came from.
- **Compare:** up to five barrels at one scale, lined up by nose, middle, widest point or rear, or overlaid. One caliper reads them all.
- **Map:** length against diameter, to spot twins and gaps.
- **Add or correct a dart** in the app, with an optional web lookup when it runs inside Claude.

## Run it

No build step and no dependencies.

```sh
npm start        # http://localhost:8080 (any static server works)
npm test         # Node 20 or newer
```

It must be served over HTTP. Opening `index.html` as a file will not work, because it loads JavaScript modules and JSON.

## Find your way around

| Path | What it is |
| --- | --- |
| `data/darts.json` | The library. Start here to add or fix a dart |
| `data/profiles.json` | Barrel outlines traced from photos (generated) |
| `js/` | The app, as plain JavaScript modules |
| `assets/barrels/`, `assets/photos/` | Photo cut-outs and product photos |
| `tools/` | Photo cut-out script and the photo-free public build |
| `AGENTS.md` | Working notes for developers and AI coding tools |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [data](docs/DATA.md), [adding a dart](docs/ADDING-A-DART.md) |

## Photos

Product photos and the barrel cut-outs made from them belong to Target Darts, Red Dragon and Shot Darts. They are here for private, personal use and no permission to publish them has been given.

- Do not turn on GitHub Pages for this repository. Pages sites are public even when the repository is private.
- For anything public, run `npm run build:public` and publish `dist-public/`. It has no manufacturer photos, and draws the barrels from their outlines instead.

The Archivo typeface is under the SIL Open Font License.
