# The data

`data/darts.json` is the only place specs are kept. Lengths and diameters are in mm, weights in grams.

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
| `point.system` | `Fixed`, `Swiss Point`, `Switch Point` or `Turbo Point` |
| `colour` | `field` background, `ink` text (contrast 4.5 or better, tested), `accent` |
| `notes` | Where sources disagree and which was used |
| `custom` | `true` for one-off darts. `balance` and a source's `url` may then be `null` |
| `sources` | `{ name, url, covers }` |

## Outlines

`profiles.json` has 121 radius samples per barrel, nose to rear, where 1.0 is the widest point. `tools/cutout.py` traces them from the photo. The app stretches each one to the published length and diameter.

How far to trust them:

- Overall length and maximum diameter are the published figures.
- Widths in between come from a photo, sometimes a render of another weight. Most traced photos had length-to-width proportions within 5% of the published ones. Bunting Gen5 was furthest out, at about 9%.
- A test checks each outline's volume against tungsten density and the stated weight. All fall within a plausible range for a drilled barrel.

## The shop shelves

`data/target.json` (Target Darts) and `data/shot.json` (Shot Darts) each hold `shop` (name, url, `path` before a product's address, `list` to check for prices, currency, date `checked`) and `darts`. A shop that charges in another currency also has `nzd`, what one unit is worth in New Zealand dollars, and `nzdDate`. A dart there has the same fields as in `darts.json`, with these differences:

| Field | Meaning |
| --- | --- |
| `shop.handle` | The product's address at the shop: `<shop.url><shop.path><handle>` |
| `shop.price` | Price for the set, in the shop's `currency` |
| `shop.was` | The usual price, if the shop shows one. The whole Shot range was 20% off on 30 December 2026 |
| `variants[].stock` | `true` in stock, `false` sold out, on the date checked |
| `variants[].length`, `diameter` | `null` if the shop sells that weight but lists no size for it. The app then won't draw it |
| `listOrder` | The shop's own order when the darts were added |

There is no `image` or `photos`. In `data/<shop>-profiles.json`, `r` is the outline and `c` is 240 colours from nose to rear, which `drawn()` in `js/barrel.js` shades to look round.

Sizes, tungsten, balance, price and stock are the shop's. `shape` follows the shop's description where it gives one and otherwise the outline. `gripZones` were written by looking at the pictures. The shop's picture may show a different weight from the one listed, so its proportions can be a few percent out. The listed size always wins, and gaps over 6% are explained in `notes`.

Shot publishes a size table and spec list for every dart, so its shape, balance, grip level, points, stems and flights are all its own figures. Its size table and its weight options disagree for Goths Visara, and its product codes are muddled for Goths Wulfaz. Both are explained in `notes`.

The Shot shelf is the Turbo Point range plus the Zen Juji, which the owner asked for. It has `Fixed` points. `check-shops` fetches it separately because it isn't in the Turbo Point list.

### What is on the Target shelf

Every tungsten steel tip dart in Target's global store on 30 December 2026 whose page says it takes Swiss Points: 120 darts. Left out:

- The nine Target darts already on the rack.
- Brass sets, and older darts with fixed or standard points (Gabriel Clemens G1 and Black, Taylor 9Five G4 and G5, Glen Durrant, Keane Barry, Danny Lauby, Danny Baggish).
- The two Star Wars lightsaber sets, because their only photos are at an angle and can't be traced.
- Taylor 9Five Gen 9, which was listed with no price, and the Marvel 100-piece set.

Target's figures: sizes, tungsten, price, stock, codes, points, stems and flights. `shape` is its shop filter, except where that disagrees with its own description or a matching dart, which `notes` explains. `balance` is only filled in when Target's text says so, for seven darts. Target publishes no grip level, so it is `null`. Stem lengths come from the box contents, or from Target's standard sizes where it only says short or intermediate. Grip names, zones, finishes, summaries and `range` groups were written for this app from the photos and text.

Prices are the full list price in US dollars. Some product pages show about a sixth less, which looks like the price without UK tax, so the checkout may be lower. Shipping to New Zealand isn't published.

### Refreshing Target

Its shop has no public product list, so `check-shops` skips it. The listing pages load prices and stock from Adobe Commerce Catalog Service while you watch, and pick a store from your location: a US connection gets US prices. New Zealand shoppers are sent to the global store, store view `default_global`. To refresh, open the product pages from New Zealand, or read the listing's own requests in a browser with that store view. Then update `price`, `was`, `stock`, `checked`, `nzd` and `nzdDate`.

## Calculated figures

- **Balance point:** the centre of mass of the outline as a solid bar. It ignores the drilled ends, point, stem and flight, so it is an estimate for the bare barrel only. The `balance` field is the published description and can disagree.
- **Similarity:** differences in length (5 mm), diameter (0.6 mm), weight (2 g) and outline (0.7 mm) are each divided by the amount shown, combined, and turned into a percentage. The amounts are a judgement, set in `FEEL` in `js/geometry.js`. Grip texture is not counted.

## Known disagreements between sources

| Dart | What differs | Used |
| --- | --- | --- |
| Humphries TX1 SP | Diameter 7.16, 7.2 or 7.3 mm. Red Dragon lists none | 7.2 |
| Hydro 03, 26g | Length 52.5 mm (Target) or 52.2 mm (retailers) | 52.5 |
| Bunting Gen5 | Balance front (Target) or even (Darts Corner) | Front |
| Bolide 05 | Balance centre (Darts Corner) or front (Arrowheadz) | Centre |
| Redux 02 | Points 30 mm in Target's text, 26 mm in its table | 30 |
| Black Marque Eclipse | Target's site now calls it Skyra. Same sizes, and the tin says Eclipse | Eclipse |
