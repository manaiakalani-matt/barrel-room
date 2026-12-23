# Architecture

```
data/darts.json ─┐
data/profiles ───┼─> store.js ──> dart objects ──> views/* ──> page
personal records ┘       ▲                            │
                         └──────── save() ────────────┘
```

`store.all()` merges three layers for each dart:

1. the library entry from `data/darts.json`
2. corrections made in the app (`specs`)
3. the personal record, available as `dart.mine`

It also attaches `dart.profile`: the traced outline, or a preset for the shape if there is no photo.

## Personal records

One record per dart, keyed by its id:

| Field | Meaning |
| --- | --- |
| `rating` | 1 to 5, or `null` |
| `fav` | true or false |
| `status`, `notes` | text |
| `setup` | `{ points, stems, flights }` |
| `specs` | corrections to library fields. Only the changed ones are stored |
| `photos` | `[{ asset, w, h }]`, uploaded photos |
| `added` | the full spec, for darts created in the app |
| `dirty` | saved here but not yet synced. Never sent to the server |

They are written to `localStorage` (`barrel-room:mine`) straight away. When the page runs as a Claude artifact they also go to its database, in the collection `mine`, which is the lasting copy and syncs between devices. A record that is still `dirty` wins over an incoming one. Otherwise the last write wins, per dart.

On any other host the data stays in that browser only, and adding photos is hidden, because there is nowhere to upload them. To support another backend, replace `connect()`, `push()`, `addPhoto()` and `removePhoto()` in `store.js`.

View state (filters, picks, toggles) is in `localStorage` under `barrel-room:view`. The life-size calibration is under `barrel-room:pxmm`, per device on purpose.

## Where it runs

| | GitHub Pages | Claude artifact |
| --- | --- | --- |
| Who can open it | Anyone | The owner only |
| Notes and ratings | Stay in that browser | Sync between devices |
| Adding photos, "Look it up" | Hidden | Available |
| Updating | Push to `main` | Publish the changed files again |

The two are updated separately and do not share personal records.

## Hosting as a Claude artifact

Publish `index.html`, `css/`, `js/`, `data/` and `assets/`, then declare:

```json
{ "db": {}, "assets": {}, "sample": { "webSearch": true } }
```

`db` holds personal records, `assets` holds uploaded photos, and `sample` powers "Look it up". Anyone who can open the artifact can read the personal records in `db`, so check that before sharing it.

## Life size

`scale.js` turns millimetres into CSS pixels. 3x iPhones have about 460 pixels per inch, so 460 ÷ 3 ÷ 25.4 = 6.04 px per mm. "Check life size" replaces the guess by matching an on-screen box to a bank card's 53.98 mm side. Page zoom and the iPhone's Display Zoom setting both change the result, and a page cannot detect them, so calibrating by card is the only reliable check. Browsers do not report a computer screen's size, so choosing Life size there opens the card check the first time.

Measured from screenshots at iPhone Pro Max size, every barrel draws within 0.15 mm of its published length and diameter (browsers snap images to whole pixels).
