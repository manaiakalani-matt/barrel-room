# Adding a dart

## In the app

Tap **+ Add a dart** on My rack, at the end of the row of quick filters. It is drawn as a generic outline for its shape, at its true size. These darts are personal records, not part of the library file.

## In the library, with a traced outline

1. Find the maker's published specs for the exact weight. The maker's figures always win. Use a retailer's only if the maker lists none, and say so in `notes`.
2. Save a side-on photo of the barrel on a plain background, as large as you can find.
3. Add the crop to `tools/cutouts.json`, following an existing entry, and the photo's address to `tools/image-sources.json`.
4. Run `python3 tools/cutout.py <folder with the photo> <dart-id>`. Leave the id off to rebuild every barrel, which needs all the original photos. Name the photo exactly as `src` in the config. The outline and colours go in `data/profiles.json`. Look at the new image in `private/barrels/`: the nose must point left with no point or stem showing. `private/` is ignored by git. Do not commit photos.
5. Compare the photo's length-to-width ratio (`photoRatio` in `data/profiles.json`) with the published one. More than 10% apart usually means the crop includes the point or stem, or the photo is another weight.
6. Add the entry to `data/darts.json`. See [DATA.md](DATA.md).
7. Lock its photo with `npm run lock-photos`. It needs the team password: see [Locked photos](ARCHITECTURE.md#locked-photos).
8. Run `npm test`.

## On a shop shelf

1. If the dart is already in the app, add only a `same` entry: see [Sold in two places](DATA.md#sold-in-two-places). Otherwise copy a full entry in that shop's file, such as `data/target.json`. Take the handle and weights from the shop's product page, and the sizes from the maker's page. If the maker lists none, use the shop's and add a note starting `Size:` that says so. The weight shown first must have a listed size. Leave out prices and stock.
2. Add the product picture's address to `tools/image-sources.json`, and an entry with `"shelf": "target"`, `"shot"`, `"depot"` or `"boys"` to `tools/cutouts.json`. If there are words above or below the dart, `rows` leaves them out. If the barrel is at an angle, give `angle` in degrees instead of `crop` and `rotate`: the script keeps the biggest thing in the picture and turns it level.
3. Run `python3 tools/cutout.py <folder> <id>`. The outline and colours go in `data/<shop>-profiles.json`. The photo cut-out goes in `private/`, which git ignores. Do not commit it.
4. Lock its photo with `npm run lock-photos`, as above.
5. Run `npm test`.

For The Boys Rack, see [What is on The Boys Rack](DATA.md#what-is-on-the-boys-rack).

`npm run check-shops` lists new Shot and Dart Depot darts that aren't in the app yet. Target has to be done another way: see [DATA.md](DATA.md#refreshing-target).
