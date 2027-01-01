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
| One of our darts (the owner's and their mates') | `data/darts.json` |
| A dart on another rack | `data/target.json`, `data/shot.json`, `data/depot.json` |
| A rack's name, intro or quick filters, or a new one | `js/shops.js`, and a tab in `index.html` |
| "Most similar darts" | `js/similar.js`, on the dart page and on Compare with one dart picked |
| Measuring, balance or similarity | `js/geometry.js` (pure, tested) |
| A filter or sort | `FACETS`, `RANGES`, `SORTS` in `js/filters.js` (pure, tested) |
| "My grip" | `js/grip.js` keeps and draws it, `js/views/grip.js` is the switch and the set-up screen, and the sums are `fingerAt()` and `gripOn()` in `js/geometry.js` |
| Life size | `js/scale.js` |
| How a barrel is drawn | `js/barrel.js` |
| The length by width map, on the Map and Compare pages | `js/plot.js` |
| Saving and syncing | `js/store.js` |
| A screen | `js/views/<name>.js` |

## Words and order

Keep these the same everywhere, so the app reads as one thing:

- The racks always go Target, Shot, Dart Depot, Our darts. For a row of buttons use `RACKS` in `js/shops.js`.
- "Our darts" ("Ours" on a button, `#ours`) is one rack for the owner and their darts mates. It used to be two, so `#rack` and `#boys` still lead there. "Our" is for the team's darts. "My" is for what belongs to whoever is holding the phone: my notes, my shortlist, my grip.
- Darts get shortlisted on a shop's rack and favourited in Our darts. It is one setting, `fav`.
- "Length" and "width", with "widest point" for the published maximum diameter.
- Apostrophes in text are ’, not ' (a test checks the data). Search treats them as the same.

## Views

Each view exports `render(el)` and returns `{ resize, picks }`. `js/app.js` owns routing and decides when to redraw. The site opens on Target (`HOME`), by the owner's choice, and `#ours` is Our darts. That and the shop screens are the same view: `render(el, shelf)`, where shelf is `'ours'` or a key in `SHOPS`.

## Shelves

`store.all()` is our darts. `store.shop('shot')` is one shop's shelf, and `store.shop()` is every shop's. `store.get(id)` finds any dart. Each dart has `shelf` (`'ours'` or the shop's key) and `forSale`.

Target's shelf is, by the owner's choice, only tungsten darts with Swiss Points, and leaves out the ones they already own. Dart Depot's shelf is only darts with points that can be swapped, and doubles are fine there.

Where two shops sell the same dart, the second entry has `same` (the first one's id), and `fill()` in `js/shops.js` copies the rest when the app loads. Use `distinct()` for any list that mixes shops, or the dart will show twice. `store.alsoAt(d)` finds its copies, and `mostSimilar()` already leaves them out.

Our darts can come from any maker or shop. The owner chooses what goes in, one link at a time.

The app has no prices, stock or sale information, also by the owner's choice (a test checks this). `forSale` in the code only means "on a shop shelf, not owned".

Our darts and the shops' are only shown together when `view.withOurs` is on, which is the "Compare with our darts" switch (`oursSwitch()` and `bindOurs()` in `js/ui.js`). It is off by default because the owner shares the site with friends. The exceptions are the list in "My grip", where people look for the dart they throw, and an "Ours" button, on the map and in `js/similar.js`: tapping it is asking. Anything new that sets a shop dart beside one of ours must check it. Don't mention our darts in shop data either. In the code, `d.mine` is something else: this device's personal record for a dart.

Keep them apart: counts and closest matches rely on `all()` meaning our darts only. "I bought these" sets `owned` in the personal record, which moves a shop dart to Our darts, on that device only, at the chosen weight.

## My grip

Each person has their own, so it is only in `localStorage` (`barrel-room:grip`), never in the database or a link. It is a picture and nothing more, by the owner's choice: no widths, tips or scores about it. It is off until someone switches it on.

A finger is saved as its distance from the front of the barrel, and keeps it on every dart: the owner tried it from the balance point and it put fingers in the wrong place. If a short barrel leaves the back finger off the end, the whole hand moves forward to fit. The gaps between fingers never change. `held()` wraps a barrel with the fingers on top. The barrel itself must not change shape or stretch. Someone can mark a finger on the point, ahead of the barrel, so each screen calls `makeRoom()` first, which moves every barrel right by the same amount. A photo is only ever a canvas in the open dialog: two taps on the ends of the barrel give its scale and angle, and it is turned level, nose left.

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
