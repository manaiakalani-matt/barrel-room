# The Barrel Room

A visual library of my dart barrels. Every barrel is drawn to one true scale from its published length and maximum diameter, so a 43 mm barrel really does look shorter than a 53 mm one. On a phone the rack is life size.

**Live site:** https://manaiakalani-matt.github.io/barrel-room/

This repository and the site are public. Every barrel is drawn, and the photos are locked with a password. See [Photos](#photos).

## What it does

- **Rack:** every barrel against one millimetre ruler. Search, filter by brand, weight, shape, balance, grip, finish, points, tungsten, length and diameter, and sort ten ways.
- **Target:** the page the site opens on. 120 tungsten darts with Swiss Points from [Target Darts](https://www.targetdarts.com), at the same scale. Pick a weight to redraw the barrel at that size, shortlist it, or mark it as bought to move it to the rack. Each links to its page at Target. There are no prices or stock, by choice, and this project is not connected to any shop or maker.
- **Shot:** the whole Turbo Point range from [Shot Darts](https://shotdarts.co.nz), 45 darts, plus the Zen Juji, with the same features and a filter for grip level.
- **Dart Depot:** all 85 steel tip darts with swappable points from [The Dart Depot](https://www.thedartdepot.co.nz) in New Zealand, from seven brands, with a filter for each point system (Swiss, Switch, Quick, Turbo and Ax). 47 of them are also on the rack, Target or Shot, and link to each other.
- **The Boys Rack:** darts from any maker or shop, for the owner's darts mates. Each links to where it was found.
- **Compare with my darts:** one switch, off to start with, so visitors see the shops' darts on their own. Turn it on and each of those shows how close it is to one of mine, the map adds my darts, and Compare offers sets that mix them in. It is remembered on that device.
- **Dart page:** drag a caliper along the barrel, see its width profile, full specs, every weight it is sold in, the darts most like it, my notes, and where each figure came from.
- **Most similar darts:** open any dart and it suggests the closest barrels from every rack, or just one, in whichever weight matches best. Each is drawn to scale with the first dart's outline over the top. Pick one dart to compare and the same suggestions appear there.
- **Compare:** up to five barrels at one scale, lined up by nose, middle, widest point or rear, or overlaid. One caliper reads them all, and a small map plots just those darts by length and width.
- **Map:** length against diameter, to spot twins and gaps, for one tab, all of them, or my own darts.
- **Add or correct a dart** in the app, with an optional web lookup when it runs inside Claude.

## Run it

No build step and no dependencies.

```sh
npm start        # http://localhost:8080 (any static server works)
npm test         # Node 20 or newer
```

`npm run check-shops` lists darts that have joined or left Shot's Turbo Point range or The Dart Depot's darts with swappable points. It can't do Target, whose shop has no public product list: see [Refreshing Target](docs/DATA.md#refreshing-target).

It must be served over HTTP. Opening `index.html` as a file will not work, because it loads JavaScript modules and JSON.

## Find your way around

| Path | What it is |
| --- | --- |
| `data/darts.json` | The library. Start here to add or fix a dart |
| `data/profiles.json` | Barrel outlines traced from photos (generated) |
| `data/target.json`, `data/target-profiles.json` | The Target shelf, and its outlines and colours (generated) |
| `data/shot.json`, `data/shot-profiles.json` | The same for the Shot shelf |
| `data/depot.json`, `data/depot-profiles.json` | The same for the Dart Depot shelf. Darts that are already in the app only list what differs |
| `js/` | The app, as plain JavaScript modules |
| `data/boys.json`, `data/boys-profiles.json` | The same for The Boys Rack, which isn't a shop |
| `locked/` | The makers' photos, encrypted (generated) |
| `tools/` | Photo tracing, locking photos, a check for new darts at Shot and Dart Depot, and the build for the private copy |
| `AGENTS.md` | Working notes for developers and AI coding tools |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [data](docs/DATA.md), [adding a dart](docs/ADDING-A-DART.md) |

## Photos

Every barrel is a drawing, made from the outline and colours traced from the maker's product picture, so logos, lettering and fine texture are missing. Names and designs belong to their makers.

The owner's darts team can tap **Unlock photos** and type a password to see the makers' photos instead. Those are in `locked/`, encrypted, and the password isn't in this repository. See [Locked photos](docs/ARCHITECTURE.md#locked-photos). The owner also has a private copy that shows photos.

Photos of the owner's 15 darts were here until 31 December 2026 and are still in the git history. The manufacturers did not give permission to publish them, so please do not reuse them.

The Archivo typeface is under the SIL Open Font License.
