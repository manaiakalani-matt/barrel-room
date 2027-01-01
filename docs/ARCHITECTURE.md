# Architecture

```
data/darts.json, target, shot, depot, boys ─┐
data/*profiles.json ────────────────────────┼─> store.js ──> dart objects ──> views/* ──> page
personal records ───────────────────────────┘       ▲                            │
                                                    └──────── save() ────────────┘
```

`store.all()` gives the owner's darts and `store.shop()` everyone else's. Each one is three layers merged:

1. the entry from its file in `data/`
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
| Makers' photos | With the team password | Always |
| Adding photos, "Look it up" | Hidden | Available |
| Updating | Push to `main` | Publish the changed files again |

The two are updated separately and do not share personal records.

## Locked photos

The photos belong to the makers, so on the public site only the owner's darts team can see them. `js/locked.js` does the work and `js/views/unlock.js` is the button and password box.

- `locked/<name>.bin` is one picture, encrypted with AES-256-GCM. The first 12 bytes are its random starting value, and its name is authenticated, so files can't be swapped.
- `locked/index.json` holds the salt, the iteration count and the encrypted list of pictures.
- The key is made from the password with PBKDF2 (SHA-256, a million rounds). Capitals, spaces and hyphens are ignored.
- The browser remembers the key, not the password, in IndexedDB (`barrel-room`), in a form scripts can't read out.
- Barrels are drawn first. When one is about to scroll into view its photo is fetched, unlocked and swapped in at the same size. If anything fails, the drawing stays.

Anyone can download the encrypted files and guess at leisure, so the password must be long and random: five or more words from a big list. There are no accounts, so one person can't be removed.

**After adding a dart or changing a photo:** put the password in `private/photo-password.txt` and run `npm run lock-photos`. The owner has the password. Only changed pictures are encrypted again.

**To change the password:** put the new one in that file and run the same command. Everyone has to type it again. The old files stay in the git history and still open with the old password.

The button stays hidden if `locked/index.json` is missing, or if the darts already have plain photos, as in the private copy.

## Hosting as a Claude artifact

Publish `index.html`, `css/`, `js/`, `data/` and `assets/`, then declare:

```json
{ "db": {}, "assets": {}, "sample": { "webSearch": true } }
```

`db` holds personal records, `assets` holds uploaded photos, and `sample` powers "Look it up". Anyone who can open the artifact can read the personal records in `db`, so check that before sharing it.

## Life size

`scale.js` turns millimetres into CSS pixels. 3x iPhones have about 460 pixels per inch, so 460 ÷ 3 ÷ 25.4 = 6.04 px per mm. "Check life size" replaces the guess by matching an on-screen box to a bank card's 53.98 mm side. Page zoom and the iPhone's Display Zoom setting both change the result, and a page cannot detect them, so calibrating by card is the only reliable check. Browsers do not report a computer screen's size, so choosing Life size there opens the card check the first time.

Measured from screenshots at iPhone Pro Max size, every barrel draws within 0.15 mm of its published length and diameter (browsers snap images to whole pixels).
