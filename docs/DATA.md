# The data

`data/darts.json` holds the owner's darts. The other racks have a file each: see [The shop shelves](#the-shop-shelves). Lengths and diameters are in mm, weights in grams.

| Field | Notes |
| --- | --- |
| `id` | Letters, digits and hyphens. Never change one: personal records are stored against it |
| `weight`, `length`, `diameter` | For the weight that is owned. `diameter` is the maximum. Length excludes the point |
| `variants` | Every weight it is sold in, `{ weight, length, diameter, sku }` |
| `shape` | `Straight`, `Torpedo`, `Bomb`, `Tapered`, `Missile`, `Scallop` or `Front-loaded`. Shot's "Bomber" is `Bomb` here |
| `balance` | `Front`, `Centre` or `Rear` |
| `gripLevel`, `gripLevelSource` | Out of 5, and who said so. Scales differ between sources, and Shot rates a few of its own 6 or 7 |
| `gripFeatures` | Short tags used by the grip filter |
| `gripZones` | Our own description, from looking at the photo |
| `point.system` | `Fixed`, `Swiss Point`, `Switch Point`, `Quick Point`, `Turbo Point` or `Ax Point` |
| `colour` | `field` background, `ink` text (contrast 4.5 or better, tested) |
| `notes` | Where sources disagree and which was used |
| `custom` | `true` for one-off darts. `balance` and a source's `url` may then be `null` |
| `sources` | `{ name, url, covers }` |

## Outlines

`profiles.json` has 121 radius samples per barrel, nose to rear, where 1.0 is the widest point. `tools/cutout.py` traces them from the photo. The app stretches each one to the published length and diameter.

Those samples (`r`) are used for measuring and comparing. The drawing uses three more fields, traced from the same cut-out:

| Field | Meaning |
| --- | --- |
| `e` | A finer outline, 361 samples, so grooves look square |
| `at` | Where each band of colour starts, in thousandths of the length from the nose |
| `c` | The colour of each band, up to 110 of them |

`js/barrel.js` paints the bands, darkens the grooves by their depth, and adds highlights that follow the shape. `python3 tools/cutout.py --redraw` makes `e`, `at` and `c` again without touching `r`.

How far to trust them:

- Overall length and maximum diameter are the published figures.
- Widths in between come from a photo, sometimes a render of another weight. Most traced photos had length-to-width proportions within 5% of the published ones. Bunting Gen5 was furthest out, at about 9%.
- A test checks each outline's volume against tungsten density and the stated weight. All fall within a plausible range for a drilled barrel.

## The shop shelves

`data/target.json` (Target Darts), `data/shot.json` (Shot Darts) and `data/depot.json` (The Dart Depot) each hold `shop` (name, url, `path` before a product's address, `list` to look in for new darts, date `checked`) and `darts`. There are no prices or stock, because the owner doesn't want them in the app. A dart there has the same fields as in `darts.json`, with these differences:

| Field | Meaning |
| --- | --- |
| `shop.handle` | The product's address at the shop: `<shop.url><shop.path><handle>` |
| `variants[].length`, `diameter` | `null` if the shop sells that weight but lists no size for it. The app then won't draw it |
| `listOrder` | The shop's own order when the darts were added. Best sellers first for Dart Depot |

Their outlines are in `data/<shop>-profiles.json`.

Sizes, tungsten and balance are the shop's. `shape` follows the shop's description where it gives one and otherwise the outline. `gripZones` were written by looking at the pictures. The shop's picture may show a different weight from the one listed, so its proportions can be a few percent out. The listed size always wins, and gaps over 6% are explained in `notes`.

Shot publishes a size table and spec list for every dart, so its shape, balance, grip level, points, stems and flights are all its own figures. Its size table and its weight options disagree for Goths Visara, and its product codes are muddled for Goths Wulfaz. Both are explained in `notes`.

The Shot shelf is the Turbo Point range plus the Zen Juji, which the owner asked for. It has `Fixed` points.

### What is on the Dart Depot shelf

Every steel tip dart there on 30 December 2026 with points you can swap: 85 darts. They use Swiss Point (Target), Switch Point (Winmau and Red Dragon), Quick Point (Harrows), Turbo Point (Shot) and Ax Point (Unicorn). Darts that only mention one of those systems but have fixed points are left out.

The owner's rule is that **the maker's size always wins**. A dart that uses the maker's size has the maker's page first in `sources`. Every other one needs a note starting `Size:` or `Width:`. A test checks all 38 full entries:

- 23 use the maker's sizes: all the Target Japan and Harrows darts, plus the MvG TS, Gary Anderson Phase 6, Clayton Hiraeth and Price Blue Original. Those last four come from the maker's listing of the same dart with other points, or of the dart it copies.
- 15 use a shop's, because Winmau, Red Dragon and Unicorn gave no size we could find for them. `notes` on each one says so. If the maker adds one, switch to it.

Balance and grip level are the shop's. `shape` follows the photo where the shop's spec list disagrees with its own description.

Grip names, zones, finishes and summaries were written for this app from the photos and text.

### What is on The Boys Rack

`data/boys.json` holds darts the owner asks for by link, from any shop. It isn't a shop itself, so its `shop` has only `name` and `checked`, and each dart has `shop: { name, url }` instead of a handle. The maker's size still wins. Ids start `boys-`, and `listOrder` counts up from 2001.

The One80 Night Hunter Silence uses One80's own size table, which gives 46 × 7.6 mm for both weights.

### Sold in two places

47 of Dart Depot's 85 are already on My rack, Target or Shot. Their entries hold only what differs, and the app fills in the rest from the original, including its outline:

| Field | Meaning |
| --- | --- |
| `same` | The id of the original, which must be a full entry |
| `weights` | The weights this shop sells. The sizes come from the original |
| `weight` | The one shown first |
| `summary`, `notes` | Only if the original's would be wrong or odd here. Darts from My rack always need a new `summary` |
| `sources` | Added to the original's |

### What is on the Target shelf

Every tungsten steel tip dart in Target's global store on 30 December 2026 whose page says it takes Swiss Points: 120 darts. Left out:

- The nine Target darts already on My rack.
- Brass sets, and older darts with fixed or standard points (Gabriel Clemens G1 and Black, Taylor 9Five G4 and G5, Glen Durrant, Keane Barry, Danny Lauby, Danny Baggish).
- The two Star Wars lightsaber sets, because their only photos are at an angle and can't be traced.
- Taylor 9Five Gen 9, whose listing was unfinished, and the Marvel 100-piece set.

Target's figures: sizes, tungsten, codes, points, stems and flights. `shape` is its shop filter, except where that disagrees with its own description or a matching dart, which `notes` explains. `balance` is only filled in when Target's text says so, for seven darts. Target publishes no grip level, so it is `null`. Stem lengths come from the box contents, or from Target's standard sizes where it only says short or intermediate. Grip names, zones, finishes, summaries and `range` groups were written for this app from the photos and text.

### Refreshing Target

Its shop has no public product list, so `check-shops` skips it. Look through its [steel tip darts](https://www.targetdarts.com/steel-tip-darts) for new ones whose page says Swiss Point. It picks a store from your location, and New Zealand shoppers are sent to the global one, so the range can differ from the UK and US stores. Then update `checked`.

## Calculated figures

- **Balance point:** the centre of mass of the outline as a solid bar. It ignores the drilled ends, point, stem and flight, so it is an estimate for the bare barrel only. The `balance` field is the published description and can disagree.
- **Similarity:** differences in length (5 mm), diameter (0.6 mm), weight (2 g) and outline (0.7 mm) are each divided by the amount shown, combined, and turned into a percentage. The amounts are a judgement, set in `FEEL` in `js/geometry.js`. Grip texture is not counted.

## Known disagreements between sources

| Dart | What differs | Used |
| --- | --- | --- |
| Humphries TX1 SP | Diameter 7.16, 7.2 or 7.3 mm at retailers. Red Dragon only lists the fixed-point version, at 7.05 | 7.2 |
| Price Blue Original | 23g is 6.4 mm (Red Dragon) or 6.45 mm (The Dart Depot). Other weights differ too | 6.4 |
| MvG TS | 25g is 6.6 mm (Winmau, as the MvG Exact) or 6.5 mm (The Dart Depot) | 6.6 |
| Anderson Phase 6 | 25g is 7.5 mm (Unicorn) or 7.4 mm (The Dart Depot) | 7.5 |
| Hydro 03, 26g | Length 52.5 mm (Target) or 52.2 mm (retailers) | 52.5 |
| Bunting Gen5 | Balance front (Target) or even (Darts Corner) | Front |
| Bolide 05 | Balance centre (Darts Corner) or front (Arrowheadz) | Centre |
| Redux 02 | Points 30 mm in Target's text, 26 mm in its table | 30 |
| Black Marque Eclipse | Target's site now calls it Skyra. Same sizes, and the tin says Eclipse | Eclipse |
