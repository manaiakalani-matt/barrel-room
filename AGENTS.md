# Notes for developers and AI coding tools

Read this before changing anything. `docs/` has the detail.

## Rules that must hold

1. **True scale is the point of the app.** A barrel is always drawn `length × s` by `diameter × s` pixels, where `s` is one pixels-per-mm value shared by everything on that screen. Never size a barrel to fit its container, and never let CSS `max-width` or `object-fit` touch `.barrel`.
2. **Never invent a spec.** Every figure in `data/` needs a source. Unknown is `null`, and the interface says "Not published". If sources disagree, choose one and explain it in `notes`.
3. **The maker's specs always win.** This is the owner's rule. Use a shop's size only when the maker lists none, and say so in `notes`. **Use the size for the owner's weight.** Other weights of the same dart have different diameters. The headline `length` and `diameter` must equal the matching row in `variants` (a test checks this).
4. **This repository is public, and `main` is live.** GitHub Pages serves it at https://manaiakalani-matt.github.io/barrel-room/, so anything pushed to `main` is published. Never commit personal details, private notes or secrets.
5. **No photos in this repo, unless they are locked.** The makers haven't given permission to publish them. Without the team password every barrel is drawn by `js/barrel.js` from the outline and colours in `data/*profiles.json`. `locked/` holds the photos encrypted, for the owner's darts team: see [Locked photos](docs/ARCHITECTURE.md#locked-photos). Unlocked cut-outs and photos go in `private/`, which git ignores. Tests fail if a dart gains an `image` or `photos`, or if a file in `locked/` isn't encrypted. **Never write the team password in a file git tracks, a commit message, an issue or a link.**
6. **Escape everything from data.** Views build HTML strings, so every value goes through `esc()`, colours through `hex()`, and links through `safeUrl()`.
7. **No build step or dependencies.** Plain ES modules, one CSS file.

## Commands

```sh
npm start             # serve on :8080
npm test              # data checks and logic tests
npm run build:private # private/site/, the files that differ in the owner's private copy
npm run check-shops   # list darts that have joined or left Shot's range or The Dart Depot
python3 tools/cutout.py <folder of originals>   # rebuild cut-outs and profiles (needs Pillow and numpy)
python3 tools/cutout.py --redraw                # redo only the drawings, from private/barrels/
```

## Where to change things

| To change | Edit |
| --- | --- |
| One of the owner's darts | `data/darts.json` |
| A dart on another rack | `data/target.json`, `data/shot.json`, `data/depot.json`, `data/boys.json` |
| A rack's name, intro or quick filters, or a new one | `js/shops.js`, and a tab in `index.html` |
| "Most similar darts" | `js/similar.js`, on the dart page and on Compare with one dart picked |
| Measuring, balance or similarity | `js/geometry.js` (pure, tested) |
| A filter or sort | `FACETS`, `RANGES`, `SORTS` in `js/filters.js` (pure, tested) |
| Life size | `js/scale.js` |
| How a barrel is drawn | `js/barrel.js` |
| The length by width map, on the Map and Compare pages | `js/plot.js` |
| Saving and syncing | `js/store.js` |
| A screen | `js/views/<name>.js` |

## Words and order

Keep these the same everywhere, so the app reads as one thing:

- The racks always go Target, Shot, Dart Depot, The Boys Rack, My rack. For a row of buttons use `RACKS` in `js/shops.js`.
- The owner's rack is "My rack", or "Mine" on a button. The app speaks as the owner: "my", not "your". The address is still `#rack`.
- Darts get shortlisted on a shop's rack and favourited on My rack. It is one setting, `fav`.
- "Length" and "width", with "widest point" for the published maximum diameter.
- Apostrophes in text are ’, not ' (a test checks the data). Search treats them as the same.

## Views

Each view exports `render(el)` and returns `{ resize, picks }`. `js/app.js` owns routing and decides when to redraw. The site opens on Target (`HOME`), by the owner's choice, and `#rack` is their own darts. The rack and the shop screens are the same view: `render(el, shelf)`, where shelf is `'mine'` or a key in `SHOPS`.

## Shelves

`store.all()` is the owner's darts. `store.shop('shot')` is one shop's shelf, and `store.shop()` is every shop's. `store.get(id)` finds any dart. Each dart has `shelf` (`'mine'` or the shop's key) and `forSale`.

Target's shelf is, by the owner's choice, only tungsten darts with Swiss Points, and leaves out the ones they already own. Dart Depot's shelf is only darts with points that can be swapped, and doubles are fine there.

Where two shops sell the same dart, the second entry has `same` (the first one's id), and `fill()` in `js/shops.js` copies the rest when the app loads. Use `distinct()` for any list that mixes shops, or the dart will show twice. `store.alsoAt(d)` finds its copies, and `mostSimilar()` already leaves them out.

The Boys Rack (`boys`, tab name "Boys") isn't a shop, so it has `team: true` in `SHOPS`. The owner chooses what goes on it, one link at a time. Each dart's `shop` is `{ name, url }`, the page the owner sent, in place of a `handle`. Its ids start `boys-`, and `same` works there too.

The app has no prices, stock or sale information, also by the owner's choice (a test checks this). `forSale` in the code only means "on a shop shelf, not owned".

The owner's darts and the shops' are only shown together when `view.withMine` is on, which is the "Compare with my darts" switch (`mineSwitch()` and `bindMine()` in `js/ui.js`). It is off by default because the owner shares the site with friends. The exception is a "Mine" button, on the map and in `js/similar.js`: tapping it is asking. Anything new that sets a shop dart beside the owner's, or says "mine", must check it. Don't mention the owner's darts in shop data either.

Keep them apart: counts, "my collection" wording and closest matches all rely on `all()` meaning owned darts only. "I bought these" sets `owned` in the personal record, which moves a shop dart onto the rack at the chosen weight.

## Traps

- **Never call a view's own `render()` to update the page.** Use `redraw()` from `js/util.js`. `app.js` holds the resize handler for whatever it drew last, so a private redraw leaves it holding a dead one. That once broke the rack after turning the phone.
- **Redraws while typing.** Saved data can arrive at any moment. `app.js` holds a redraw while a field has focus or the dialog is open. Forms save with `{ quiet: true }`. If you save from somewhere that may keep focus, update your own part of the page yourself, as `gallery()` does.
- **Hash routes** may only use letters, digits and hyphens (`#dart-bolide-01`). The Claude host drops anything else.
- **Inside Claude** there is no `alert`, `confirm`, `window.open`, download link or service worker. Deletes use "tap again" buttons.
- **`claude.use()` may return `null`** or take a long time. Everything must work without it.
- **Row clicks:** the link in a rack row covers the row with `::after`. Anything placed above it needs `pointer-events: none`, or taps stop working.
- **Test at 360 px wide** and in dark mode. Life size overflows if a barrel is longer than about 55 mm.

## Known limits

- Outlines are traced from product photos. The ends are exact, but widths in between are estimates. See `docs/DATA.md`.
- Goodwin Gen1 is a custom dart with no published specs. Size and weight came from its owner. Tungsten, balance and point system are still unknown, so they are `null`.
- Grip descriptions (`gripZones`) were written by looking at the photos, not taken from the makers.
