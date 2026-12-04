"""Generate YouTube thumbnail candidates with OpenAI's image model, passing the phifa logo in.

    node scripts/logo.mjs out/thumbs                     # the logo as PNGs (reference images)
    python3 scripts/thumbnail.py ring cloud ... [--n 1] [--size 2560x1440] [--out out/thumbs]
    python3 scripts/thumbnail.py --relogo out/thumbs/ring-1.png ...

The model draws the logo from the reference images closely but not exactly, so --relogo finds its
mark (by its teal hexagon, near the top or bottom edge), paints it out and lays the exact mark
(logo-mark-clear.png) over it at the same size, writing <name>-<k>-final.png and the 1280 JPEG.

Prompts live in video/images/thumbnails.json: each concept's visual, plus the shared text block
(title, logo, name) and art direction. Each candidate is written at the generated size and as a
1280x720 JPEG for YouTube (<name>-<k>.png, <name>-<k>-1280.jpg). The key is never printed.
"""

from __future__ import annotations

import argparse
import base64
import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import requests
from PIL import Image

from keys import key

ROOT = Path(__file__).resolve().parents[1]
MODEL = "gpt-image-2.6-sunburst"


def generate(name: str, prompt: str, refs: list[Path], a: argparse.Namespace) -> list[str]:
    files = [("image[]", (p.name, p.read_bytes(), "image/png")) for p in refs]
    data = {"model": a.model, "prompt": prompt, "size": a.size, "quality": a.quality, "n": str(a.n), "output_format": "png"}
    r = requests.post(
        "https://api.openai.com/v1/images/edits",
        headers={"Authorization": f"Bearer {key('OPENAI_API_KEY')}"},
        data=data,
        files=files,
        timeout=900,
    )
    if not r.ok:
        return [f"{name}: OpenAI error {r.status_code}: {r.text[:400]}"]
    out = []
    for im in r.json()["data"]:
        k = 1
        while (a.out / f"{name}-{k}.png").exists():
            k += 1
        png = base64.b64decode(im["b64_json"])
        (a.out / f"{name}-{k}.png").write_bytes(png)
        small = Image.open(io.BytesIO(png)).convert("RGB").resize((1280, 720), Image.LANCZOS)
        small.save(a.out / f"{name}-{k}-1280.jpg", quality=92, optimize=True)
        out.append(f"wrote {name}-{k}.png and {name}-{k}-1280.jpg")
    return out


def relogo(src: Path, mark: Path) -> Image.Image:
    import cv2

    im = Image.open(src).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    H, W, _ = a.shape
    from scipy import ndimage

    # the mark's teal hexagon: a roughly square, mostly hollow teal outline near the top or bottom
    best = None
    for y0, y1 in [(0, int(H * 0.32)), (int(H * 0.68), H)]:
        sub = a[y0:y1]
        r, g, b = sub[..., 0], sub[..., 1], sub[..., 2]
        teal = (g > 150) & (b > 140) & (r < 150) & (g - r > 60)
        lab, _ = ndimage.label(ndimage.binary_dilation(teal, iterations=6))
        for k, sl in enumerate(ndimage.find_objects(lab), 1):
            h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
            own = teal & (lab == k)
            fill = own.sum() / (w * h)
            if 60 < w < 520 and 0.75 < h / w < 1.35 and 0.03 < fill < 0.4 and (best is None or own.sum() > best[0]):
                best = (own.sum(), y0, own)
    if best is None:
        raise SystemExit(f"{src.name}: no logo found")
    _, y0, teal = best
    ys, xs = np.nonzero(teal)
    x0, x1 = np.percentile(xs, [0.5, 99.5])
    v0, v1 = np.percentile(ys, [0.5, 99.5])
    cx, cy, tw, th = (x0 + x1) / 2, (v0 + v1) / 2 + y0, x1 - x0, v1 - v0
    if not (50 < tw < 500 and 0.75 < th / tw < 1.35):
        raise SystemExit(f"{src.name}: no logo found (teal box {tw:.0f} x {th:.0f})")
    u = (tw / 32.6 + th / 34.6) / 2  # pixels per unit of the 64-unit mark (its hexagon, with stroke)
    # paint out the drawn mark: everything brighter than the tile within the mark's radius
    R = int(23 * u)
    X0, Y0 = int(cx - R), int(cy - R)
    win = a[Y0 : Y0 + 2 * R, X0 : X0 + 2 * R]
    lum = win.mean(axis=2)
    yy, xx = np.mgrid[: 2 * R, : 2 * R]
    disk = (xx - R) ** 2 + (yy - R) ** 2 <= R**2
    mask = ((lum > np.median(lum[disk]) + 14) & disk).astype(np.uint8) * 255
    mask = cv2.dilate(mask, np.ones((7, 7), np.uint8))
    full = np.zeros((H, W), np.uint8)
    full[Y0 : Y0 + 2 * R, X0 : X0 + 2 * R] = mask
    bgr = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
    clean = cv2.inpaint(bgr, full, 9, cv2.INPAINT_TELEA)
    out = Image.fromarray(cv2.cvtColor(clean, cv2.COLOR_BGR2RGB)).convert("RGBA")
    m = Image.open(mark).convert("RGBA")
    size = round(64 * u)
    m = m.resize((size, size), Image.LANCZOS)
    out.alpha_composite(m, (round(cx - 31.5 * u), round(cy - 31.5 * u)))
    return out.convert("RGB")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*")
    ap.add_argument("--relogo", nargs="+", type=Path)
    ap.add_argument("--size", default="2560x1440")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--model", default=MODEL)
    ap.add_argument("--n", type=int, default=1)
    ap.add_argument("--out", type=Path, default=ROOT / "out" / "thumbs")
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    if a.relogo:
        for src in a.relogo:
            fixed = relogo(src, a.out / "logo-mark-clear.png")
            fixed.save(src.with_name(src.stem + "-final.png"))
            fixed.resize((1280, 720), Image.LANCZOS).save(src.with_name(src.stem + "-1280.jpg"), quality=92, optimize=True)
            print(f"relogo {src.name} -> {src.stem}-final.png, {src.stem}-1280.jpg")
        return
    p = json.loads((ROOT / "images" / "thumbnails.json").read_text())
    refs = [a.out / "logo-mark.png", a.out / "logo-lockup.png"]
    jobs = {n: p[n] + " " + p["_text"] + p["_style"] for n in a.names}
    with ThreadPoolExecutor(max_workers=len(jobs)) as ex:
        for lines in ex.map(lambda n: generate(n, jobs[n], refs, a), jobs):
            print("\n".join(lines), flush=True)


if __name__ == "__main__":
    main()
