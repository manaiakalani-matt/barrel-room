#!/usr/bin/env python3
"""Cut barrels out of product-style photos and trace their profiles.

    python3 tools/cutout.py <folder-with-source-images> [dart-id ...]

Reads  tools/cutouts.json   crop / rotation / nose / rear settings per dart
Writes assets/barrels/<id>.webp   transparent barrel, nose left, trimmed to the barrel
       data/profiles.json         121 radius samples, nose to rear, 1.0 = widest point

The source photo needs a plain, even background. The app stretches the result to the
PUBLISHED length and maximum diameter, so only the barrel's shape comes from the photo.
Needs: pillow, numpy.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SAMPLES = 121
THRESHOLD = 22      # how different from the background a pixel must be to count as barrel


def despike(edge):
    """Remove one- or two-column dropouts where a bright highlight touches the edge."""
    med = np.array([np.median(edge[max(0, i - 3):i + 4]) for i in range(len(edge))])
    return np.where(np.abs(edge - med) > 3, med, edge)


def on_white(path):
    im = Image.open(path).convert("RGBA")
    white = Image.new("RGBA", im.size, "white")
    white.alpha_composite(im)
    return white.convert("RGB")


def straighten(im, angle):
    """For a photo with several things at an angle: keep the biggest one, and turn it level."""
    px = np.asarray(im).astype(int)
    seen = np.abs(px - 255).max(axis=2) > 16
    n = 250
    small = np.asarray(Image.fromarray((seen * 255).astype(np.uint8)).resize((n, n), Image.BOX)) > 90
    label, best, count = np.zeros((n, n), int), (0, 0), 0
    for y, x in zip(*np.where(small)):
        if label[y, x]:
            continue
        count += 1
        label[y, x], todo, size = count, [(y, x)], 0
        while todo:
            a, b = todo.pop()
            size += 1
            for u, v in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= u < n and 0 <= v < n and small[u, v] and not label[u, v]:
                    label[u, v] = count
                    todo.append((u, v))
        best = max(best, (size, count))
    # Wipe the other things rather than keeping only this one, so bright highlights stay as they are.
    other = Image.fromarray((((label > 0) & (label != best[1])) * 255).astype(np.uint8)).resize(im.size, Image.NEAREST)
    other = np.asarray(other.filter(ImageFilter.MaxFilter(17))) > 0
    im = Image.fromarray(np.where(other[..., None], 255, px).astype(np.uint8))
    im = im.rotate(angle, expand=True, fillcolor="white", resample=Image.BICUBIC)
    rows = np.where((np.abs(np.asarray(im).astype(int) - 255).max(axis=2) > 16).sum(axis=1) > 60)[0]
    return im.crop((0, max(0, rows[0] - 25), im.width, rows[-1] + 26))


def cut(cfg, folder):
    im = on_white(folder / cfg["src"])
    if "angle" in cfg:
        im = straighten(im, cfg["angle"])
    else:
        w, h = im.size
        im = im.crop((int(cfg["crop"][0] * w), 0, int(cfg["crop"][1] * w), h))
        im = im.rotate(cfg["rotate"], expand=True)
    if cfg.get("enlarge"):  # small photo: enlarge first so the edge is traced smoothly
        im = im.resize((im.width * cfg["enlarge"], im.height * cfg["enlarge"]), Image.LANCZOS)
    im = im.crop((cfg["nose"], 0, cfg["rear"], im.size[1]))
    px = np.asarray(im).astype(float)
    bg = np.median(np.concatenate([px[:3], px[-3:]]).reshape(-1, 3), axis=0)
    diff = np.abs(px - bg).max(axis=2)
    mask = diff > cfg.get("threshold", THRESHOLD)
    H, W = mask.shape
    top = np.where(mask.any(0), mask.argmax(0), H // 2).astype(float)
    bot = np.where(mask.any(0), H - 1 - mask[::-1].argmax(0), H // 2).astype(float)
    top, bot = despike(top), despike(bot)
    rows = np.arange(H)[:, None]
    # half a pixel in from the detected edge, so no light background fringe survives
    alpha = np.clip(np.minimum(rows - top[None, :] + 0.5, bot[None, :] - rows + 0.5), 0, 1)
    if "levels" in cfg:  # overexposed photo: stretch the tones so the metal has some depth
        lo, hi = cfg["levels"]
        px = np.clip((px - lo) / (hi - lo), 0, 1) * 255
    rgba = np.dstack([px, alpha * 255]).astype(np.uint8)
    r = (bot - top + 1) / 2
    centre = np.median((top + bot) / 2)
    rmax = np.percentile(r, 99.5)
    y0, y1 = int(round(centre - rmax)), int(round(centre + rmax)) + 1
    # Trim to the rows you can actually see. Any empty row left in would be stretched along with
    # the barrel and draw it thinner than its published diameter.
    seen = np.where((alpha[max(0, y0):min(H, y1)] > 0.5).any(1))[0] + max(0, y0)
    out = Image.fromarray(rgba, "RGBA").crop((0, int(seen[0]), W, int(seen[-1]) + 1))
    idx = np.linspace(0, W - 1, SAMPLES)
    prof = np.interp(idx, np.arange(W), r)
    prof = prof / prof.max()  # the samples can step over the sharpest ridge, which would draw it too thin
    return out, [round(float(min(1, v)), 4) for v in prof], W / (2 * rmax), bands(px, top, bot)


def bands(px, top, bot, n=240):
    """The barrel's colour at n points along its length, so it can be drawn without the photo."""
    W, found = px.shape[1], []
    for k in range(n):
        a, b = int(k * W / n), max(int((k + 1) * W / n), int(k * W / n) + 1)
        c = (a + b) // 2
        lo, hi = top[c], bot[c]
        # the middle two thirds: away from the dark edges, which the app shades itself
        strip = px[int(lo + (hi - lo) * 0.17):int(hi - (hi - lo) * 0.17) + 1, a:b]
        flat = strip.reshape(-1, 3)
        # mean of the lighter pixels, leaving out the brightest glints
        order = np.argsort(flat.sum(axis=1))
        first = int(len(order) * 0.45)
        some = flat[order[first:max(int(len(order) * 0.85), first + 1)]]
        r, g, bl = np.clip(some.mean(axis=0), 0, 255).astype(int)
        found.append(f"#{r:02x}{g:02x}{bl:02x}")
    return found


def main():
    folder = Path(sys.argv[1])
    config = json.loads((ROOT / "tools/cutouts.json").read_text())
    ids = sys.argv[2:] or [k for k in config if not k.startswith("_")]
    pfile = ROOT / "data/profiles.json"
    profiles = json.loads(pfile.read_text()) if pfile.exists() else {}
    shops = {}
    for i in ids:
        img, prof, ratio, colours = cut(config[i], folder)
        if config[i].get("width"):  # large original: no need to ship more pixels than a phone shows
            img = img.resize((config[i]["width"], round(img.height * config[i]["width"] / img.width)), Image.LANCZOS)
        shelf = config[i].get("shelf")  # "target" or "shot" for a dart in a shop, nothing for the owner's
        if shelf:
            # Shop darts: only the outline and colours are public. The cut-out photo goes in private/,
            # which git ignores.
            out = ROOT / "private/barrels"
            out.mkdir(parents=True, exist_ok=True)
            sfile = ROOT / f"data/{shelf}-profiles.json"
            if shelf not in shops:
                shops[shelf] = (sfile, json.loads(sfile.read_text()) if sfile.exists() else {})
            shops[shelf][1][i] = {"photoRatio": round(ratio, 3), "r": prof, "c": colours}
        else:
            out = ROOT / "assets/barrels"
            profiles[i] = {"photoRatio": round(ratio, 3), "r": prof}
        img.save(out / f"{i}.webp", quality=90, method=6)
        print(f"{i:24s} {img.size}  length/diameter in photo = {ratio:.2f}")
    write(pfile, profiles)
    for path, data in shops.values():
        write(path, data)


def write(path, data):
    path.write_text("{\n" + ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(data.items())) + "\n}\n")


if __name__ == "__main__":
    main()
