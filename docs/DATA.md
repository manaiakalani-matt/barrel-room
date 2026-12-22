# The data

`data/darts.json` is the only place specs are kept. Lengths and diameters are in mm, weights in grams.

| Field | Notes |
| --- | --- |
| `id` | Letters, digits and hyphens. Never change one: personal records are stored against it |
| `weight`, `length`, `diameter` | For the weight that is owned. `diameter` is the maximum. Length excludes the point |
| `variants` | Every weight it is sold in, `{ weight, length, diameter, sku }` |
| `shape` | `Straight`, `Torpedo`, `Bomb`, `Tapered` or `Front-loaded` |
| `balance` | `Front`, `Centre` or `Rear` |
| `gripLevel`, `gripLevelSource` | Out of 5, and who said so. Scales differ between sources |
| `gripFeatures` | Short tags used by the grip filter |
| `gripZones` | Our own description, from looking at the photo |
| `point.system` | `Fixed`, `Swiss Point` or `Switch Point` |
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
