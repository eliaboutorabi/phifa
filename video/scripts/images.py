"""Generate the video's illustrative images with OpenAI's image model.

    python3 video/scripts/images.py intro-sky [--size 3840x2160] [--quality high]

Prompts live in video/images/prompts.json (name -> prompt), so every image can be regenerated.
Images are written to video/public/images/<name>.png. They are conceptual illustrations only:
the prompts forbid text, numbers and charts, because every figure that shows data is drawn from
results/ by the composition itself. The key is read by keys.py and never printed.
"""

from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path

import requests

from keys import key

ROOT = Path(__file__).resolve().parents[1]
MODEL = "gpt-image-2.6-sunburst"

STYLE = (
    " Art direction for the whole series: a minimal conceptual still life, photographed in a studio"
    " like a still for a luxury watch campaign or a Quanta Magazine cover. Seamless deep midnight-navy"
    " backdrop (#070b15 to #0c1222), polished warm gold (#d8b26e) and matte ivory (#ebe5d5) objects,"
    " at most one soft rose (#f28db6) accent. Soft directional key light, gentle falloff, subtle"
    " reflections, shallow depth of field, very fine detail. Quiet, refined, generous negative space,"
    " no clutter. No text, no letters, no numbers, no logos, no charts, no watermark."
)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="+")
    ap.add_argument("--size", default="3840x2160")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--model", default=MODEL)
    ap.add_argument("--n", type=int, default=1)
    a = ap.parse_args()
    prompts = json.loads((ROOT / "images" / "prompts.json").read_text())
    out = ROOT / "public" / "images"
    out.mkdir(parents=True, exist_ok=True)
    for name in a.names:
        body = {
            "model": a.model,
            "prompt": prompts[name] + STYLE,
            "size": a.size,
            "quality": a.quality,
            "output_format": "png",
            "n": a.n,
        }
        r = requests.post(
            "https://api.openai.com/v1/images/generations",
            headers={"Authorization": f"Bearer {key('OPENAI_API_KEY')}"},
            json=body,
            timeout=600,
        )
        if not r.ok:
            raise SystemExit(f"OpenAI error {r.status_code} for {name}: {r.text[:600]}")
        d = r.json()
        for k, im in enumerate(d["data"]):
            fn = f"{name}.png" if a.n == 1 else f"{name}-{k + 1}.png"
            (out / fn).write_bytes(base64.b64decode(im["b64_json"]))
            print(f"wrote {fn} ({d.get('size')}, {d.get('quality')}, model {a.model})")


if __name__ == "__main__":
    main()
