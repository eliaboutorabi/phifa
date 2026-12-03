"""Generate a quiet instrumental bed for a clip with the ElevenLabs Music API.

    python3 video/scripts/music.py 01-intro --seconds 38 [--model music_v2_5] [--tag take2]

The prompt lives in video/narration/<clip>.music.txt. Writes video/public/audio/<clip>-music.mp3.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import requests

from keys import key

ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("clip")
    ap.add_argument("--seconds", type=float, default=38)
    ap.add_argument("--model", default="music_v2_5")
    ap.add_argument("--tag", default="")
    a = ap.parse_args()
    prompt = (ROOT / "narration" / f"{a.clip}.music.txt").read_text().strip()
    r = requests.post(
        "https://api.elevenlabs.io/v1/music",
        headers={"xi-api-key": key("ELEVENLABS_API_KEY"), "Content-Type": "application/json"},
        json={
            "prompt": prompt,
            "music_length_ms": int(a.seconds * 1000),
            "model_id": a.model,
            "force_instrumental": True,
        },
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
