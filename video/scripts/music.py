"""Generate a quiet instrumental score for a clip with the ElevenLabs Music API.

    python3 video/scripts/music.py 01-intro [--seed 7] [--tag take2]
    python3 video/scripts/music.py 01-intro --prompt --seconds 38

By default the score follows a composition plan, video/narration/<clip>.music.json: sections whose
lengths follow the clip's edit (music_v2_5 always keeps section lengths), so the music turns where
the picture turns. --prompt uses the free prompt in <clip>.music.txt instead. Writes
video/public/audio/<clip>-music[-tag].mp3.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import requests

from keys import key

ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("clip")
    ap.add_argument("--prompt", action="store_true", help="use <clip>.music.txt, not the plan")
    ap.add_argument("--seconds", type=float, default=38, help="length, with --prompt")
    ap.add_argument("--seed", type=int, default=None, help="with a plan only")
    ap.add_argument("--model", default="music_v2_5")
    ap.add_argument("--tag", default="")
    a = ap.parse_args()
    plan = ROOT / "narration" / f"{a.clip}.music.json"
    if plan.exists() and not a.prompt:
        chunks = json.loads(plan.read_text())["chunks"]
        body: dict = {"composition_plan": {"chunks": chunks}, "model_id": a.model}
        if a.seed is not None:
            body["seed"] = a.seed
        print(f"plan: {len(chunks)} sections, {sum(c['duration_ms'] for c in chunks) / 1000:.1f} s")
    else:
        body = {
            "prompt": (ROOT / "narration" / f"{a.clip}.music.txt").read_text().strip(),
            "music_length_ms": int(a.seconds * 1000),
            "model_id": a.model,
            "force_instrumental": True,
        }
    r = requests.post(
        "https://api.elevenlabs.io/v1/music",
        headers={"xi-api-key": key("ELEVENLABS_API_KEY"), "Content-Type": "application/json"},
        json=body,
        timeout=600,
    )
    if not r.ok:
        raise SystemExit(f"ElevenLabs music error {r.status_code}: {r.text[:500]}")
    out = ROOT / "public" / "audio"
    out.mkdir(parents=True, exist_ok=True)
    name = f"{a.clip}-music{('-' + a.tag) if a.tag else ''}.mp3"
    (out / name).write_bytes(r.content)
    print(f"wrote {name}: {len(r.content) / 1e6:.2f} MB, content-type {r.headers.get('content-type')}")


if __name__ == "__main__":
    main()
