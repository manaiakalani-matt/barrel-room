# The Barrel Room

A visual library of my dart barrels. Every barrel is drawn to one true scale from its published length and maximum diameter, so a 43 mm barrel really does look shorter than a 53 mm one. On a phone the rack is life size.

**Live site:** https://manaiakalani-matt.github.io/barrel-room/

This repository and the site are public. They include manufacturers' product photos, which are not covered by any licence here. See [Photos](#photos).

## What it does

- **Rack:** every barrel against one millimetre ruler. Search, filter by brand, weight, shape, balance, grip, finish, points, tungsten, length and diameter, and sort ten ways.
- **Target:** 120 tungsten darts with Swiss Points from [Target Darts](https://www.targetdarts.com), at the same scale. Each shows its price in US dollars with a rough New Zealand figure and which weights are in stock. Pick a weight to redraw the barrel at that size, shortlist it, or mark it as bought to move it to the rack. This project is not connected to the shop.
- **Shot:** the whole Turbo Point range from [Shot Darts](https://shotdarts.co.nz), 45 darts, plus the Zen Juji, with the same features and a filter for grip level.
- **Compare with my darts:** one switch, off to start with, so visitors see the shops on their own. Turn it on and every dart for sale shows how close it is to one of mine, the map adds my darts, and Compare offers sets that mix them in. It is remembered on that device.
- **Dart page:** drag a caliper along the barrel, see its width profile, full specs, every weight it is sold in, its closest matches in the shops (and in my collection, with the switch on), photos, my notes, and where each figure came from.
- **Compare:** up to five barrels at one scale, lined up by nose, middle, widest point or rear, or overlaid. One caliper reads them all.
- **Map:** length against diameter, to spot twins and gaps, for either shop, both, or my own darts.
- **Add or correct a dart** in the app, with an optional web lookup when it runs inside Claude.

## Run it

No build step and no dependencies.

```sh
npm start        # http://localhost:8080 (any static server works)
npm test         # Node 20 or newer
```

Shop prices and stock are a snapshot, and each page shows the date. To refresh them, run `npm run check-shops`, look at the changes, then commit. It also lists anything new in Shot's range. It can't do Target, whose shop has no public product list: see [Refreshing Target](docs/DATA.md#refreshing-target).

It must be served over HTTP. Opening `index.html` as a file will not work, because it loads JavaScript modules and JSON.

## Find your way around

| Path | What it is |
| --- | --- |
| `data/darts.json` | The library. Start here to add or fix a dart |
| `data/profiles.json` | Barrel outlines traced from photos (generated) |
| `data/target.json`, `data/target-profiles.json` | The Target shelf, and its outlines and colours (generated) |
| `data/shot.json`, `data/shot-profiles.json` | The same for the Shot shelf |
| `js/` | The app, as plain JavaScript modules |
| `assets/barrels/`, `assets/photos/` | Photo cut-outs and product photos |
| `tools/` | Photo cut-out script, shop price check, and the photo-free and private builds |
| `AGENTS.md` | Working notes for developers and AI coding tools |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [data](docs/DATA.md), [adding a dart](docs/ADDING-A-DART.md) |

## Photos

Product photos and the barrel cut-outs made from them belong to Target Darts, Red Dragon and Shot Darts. They are shown on a personal hobby page. The manufacturers have not given permission to publish them, so please do not reuse them. The Goodwin Gen1 photos were supplied by the dart's owner.

The Target and Shot shelves have no photos here. Their barrels are drawn from outlines and colours traced from the shops' product pictures.

If a manufacturer asks for its photos to be removed:

1. Delete that brand's files from `assets/barrels/` and `assets/photos/`, and the matching `image` and `photos` fields from `data/darts.json`. The app then draws those barrels from their traced outlines, at the same scale.
2. Remember that the files stay in the git history until it is rewritten.

`npm run build:public` makes a copy of the whole site with no photos at all, in `dist-public/`.

The Archivo typeface is under the SIL Open Font License.
