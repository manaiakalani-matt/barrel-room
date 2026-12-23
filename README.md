# The Barrel Room

A visual library of my dart barrels. Every barrel is drawn to one true scale from its published length and maximum diameter, so a 43 mm barrel really does look shorter than a 53 mm one. On a phone the rack is life size.

**Live site:** https://manaiakalani-matt.github.io/barrel-room/

This repository and the site are public. They include manufacturers' product photos, which are not covered by any licence here. See [Photos](#photos).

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
| `tools/` | Photo cut-out script and the photo-free build |
| `AGENTS.md` | Working notes for developers and AI coding tools |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [data](docs/DATA.md), [adding a dart](docs/ADDING-A-DART.md) |

## Photos

Product photos and the barrel cut-outs made from them belong to Target Darts, Red Dragon and Shot Darts. They are shown on a personal hobby page. The manufacturers have not given permission to publish them, so please do not reuse them. The Goodwin Gen1 photos were supplied by the dart's owner.

If a manufacturer asks for its photos to be removed:

1. Delete that brand's files from `assets/barrels/` and `assets/photos/`, and the matching `image` and `photos` fields from `data/darts.json`. The app then draws those barrels from their traced outlines, at the same scale.
2. Remember that the files stay in the git history until it is rewritten.

`npm run build:public` makes a copy of the whole site with no photos at all, in `dist-public/`.

The Archivo typeface is under the SIL Open Font License.
