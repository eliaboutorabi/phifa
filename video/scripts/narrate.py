"""Narrate a clip with ElevenLabs and save the audio and the word timings.

    python3 video/scripts/narrate.py 01-intro [--voice <voice_id>] [--model eleven_multilingual_v2] [--tag eli]

Reads video/narration/<clip>.txt and writes video/public/audio/<clip>[-tag].mp3 and
video/public/audio/<clip>[-tag].json. The JSON holds the voice, model, text and one entry per word
with start and end times in seconds (from the character alignment the API returns), which the
Remotion composition uses to time its scenes. The key is read by keys.py and never printed.
"""

from __future__ import annotations

import argparse
import base64
import json
import re
from pathlib import Path

import requests

from keys import key

API = "https://api.elevenlabs.io"
ROOT = Path(__file__).resolve().parents[1]

# Names the voice misreads, written form -> what it is asked to say. One word each, so that the word
# timings map back to the written words one to one (the take's JSON keeps the written form).
SAY = {"TransXion": "Transexion"}


def spoken(text: str) -> str:
    for w, s in SAY.items():
        text = re.sub(rf"\b{w}", s, text)
    return text


def written(words: list[dict], text: str) -> list[dict]:
    ws = text.split()
    if len(ws) == len(words):
        for x, w in zip(words, ws):
            x["w"] = w
    return words


def words_from_alignment(al: dict) -> list[dict]:
    chars = al["characters"]
    t0 = al["character_start_times_seconds"]
    t1 = al["character_end_times_seconds"]
    words: list[dict] = []
    cur, s, e = "", None, None
    for c, a, b in zip(chars, t0, t1):
        if c.isspace():
            if cur:
                words.append({"w": cur, "t0": s, "t1": e})
            cur, s, e = "", None, None
            continue
        if not cur:
            s = a
        cur += c
        e = b
    if cur:
        words.append({"w": cur, "t0": s, "t1": e})
    return words


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("clip")
    ap.add_argument("--voice", default="LYiUvJh5M7fKL0ngMQ1v", help="default: ELI")
    # ELI is a professional clone fine-tuned for eleven_multilingual_v2
    ap.add_argument("--model", default="eleven_multilingual_v2")
    ap.add_argument("--tag", default="")
    ap.add_argument("--stability", type=float, default=0.5)
    ap.add_argument("--similarity", type=float, default=0.75)
    ap.add_argument("--style", type=float, default=None)
    ap.add_argument("--speed", type=float, default=None)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--format", default="mp3_44100_192")
    a = ap.parse_args()

    text = (ROOT / "narration" / f"{a.clip}.txt").read_text().strip()
    text = re.sub(r"\s*\n\s*", " ", text)
    settings: dict = {"stability": a.stability, "similarity_boost": a.similarity, "use_speaker_boost": True}
    if a.style is not None:
        settings["style"] = a.style
    if a.speed is not None:
        settings["speed"] = a.speed
    body = {"text": spoken(text), "model_id": a.model, "voice_settings": settings, "seed": a.seed}
    r = requests.post(
        f"{API}/v1/text-to-speech/{a.voice}/with-timestamps",
        params={"output_format": a.format},
        headers={"xi-api-key": key("ELEVENLABS_API_KEY"), "Content-Type": "application/json"},
        json=body,
        timeout=300,
    )
    if not r.ok:
        raise SystemExit(f"ElevenLabs error {r.status_code}: {r.text[:500]}")
    d = r.json()
    out = ROOT / "public" / "audio"
    out.mkdir(parents=True, exist_ok=True)
    stem = a.clip + (f"-{a.tag}" if a.tag else "")
    ext = "mp3" if a.format.startswith("mp3") else "wav"
    (out / f"{stem}.{ext}").write_bytes(base64.b64decode(d["audio_base64"]))
    al = d.get("alignment") or d.get("normalized_alignment")
    words = written(words_from_alignment(al), text)
    meta = {
        "clip": a.clip,
        "voice_id": a.voice,
        "model_id": a.model,
        "voice_settings": settings,
        "seed": a.seed,
        "text": text,
        "duration": words[-1]["t1"] if words else 0,
        "words": words,
    }
    (out / f"{stem}.json").write_text(json.dumps(meta, indent=1))
    print(f"wrote {stem}.{ext}: {len(words)} words, {meta['duration']:.2f} s")


if __name__ == "__main__":
    main()
