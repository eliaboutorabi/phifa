"""
Re-record one sentence of a take in several versions, with the sentences around it as context,
so a phrase whose intonation is wrong can be replaced without re-recording the whole clip.

    python3 retake.py 01-intro-eli 2 --text "We ask one question. What does topology add?" --seeds 1 2 3

Sentence 2 counts from 0 in the take's text. Writes public/audio/<take>-s<k>-<n>.mp3 and .json for
each version n, with the same voice, model and settings as the take. Choose one by ear or with
pitch.py, then splice.py puts it in.
"""
import argparse
import base64
import json
import re
from pathlib import Path

import requests

from keys import key
from narrate import API, spoken, words_from_alignment, written

AUDIO = Path(__file__).resolve().parent.parent / "public" / "audio"


def sentences(text: str) -> list[str]:
    return [s for s in re.split(r"(?<=[.?!])\s+", text.strip()) if s]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("take")
    ap.add_argument("k", type=int)
    ap.add_argument("--text", action="append", help="wording(s) to try; default: the sentence as written")
    ap.add_argument("--seeds", type=int, nargs="+", default=[1, 2, 3])
    ap.add_argument("--prev", help="context before (default: the take's earlier sentences)")
    ap.add_argument("--next", dest="nxt", help="context after (default: the take's later sentences)")
    ap.add_argument("--stability", type=float, help="override the take's stability")
    ap.add_argument("--start", type=int, default=1, help="number of the first version written")
    a = ap.parse_args()
    meta = json.loads((AUDIO / f"{a.take}.json").read_text())
    ss = sentences(meta["text"])
    prev = a.prev if a.prev is not None else " ".join(ss[: a.k])
    next_ = a.nxt if a.nxt is not None else " ".join(ss[a.k + 1 :])
    texts = a.text or [ss[a.k]]
    settings = dict(meta["voice_settings"])
    if a.stability is not None:
        settings["stability"] = a.stability
    n = a.start - 1
    for text in texts:
        for seed in a.seeds:
            n += 1
            body = {
                "text": spoken(text),
                "model_id": meta["model_id"],
                "voice_settings": settings,
                "seed": seed,
                "previous_text": spoken(prev) if prev else prev,
                "next_text": spoken(next_) if next_ else next_,
            }
            r = requests.post(
                f"{API}/v1/text-to-speech/{meta['voice_id']}/with-timestamps",
                params={"output_format": "mp3_44100_192"},
                headers={"xi-api-key": key("ELEVENLABS_API_KEY"), "Content-Type": "application/json"},
                json=body,
                timeout=300,
            )
            if not r.ok:
                raise SystemExit(f"ElevenLabs error {r.status_code}: {r.text[:300]}")
            d = r.json()
            stem = f"{a.take}-s{a.k}-{n}"
            (AUDIO / f"{stem}.mp3").write_bytes(base64.b64decode(d["audio_base64"]))
            words = written(words_from_alignment(d.get("alignment") or d.get("normalized_alignment")), text)
            out = {**meta, "text": text, "seed": seed, "voice_settings": settings, "words": words, "duration": words[-1]["t1"],
                   "retake_of": {"take": a.take, "sentence": a.k}}
            (AUDIO / f"{stem}.json").write_text(json.dumps(out, indent=1))
            print(f"{stem}: seed {seed}, {text!r}, {words[-1]['t1']:.2f} s")


if __name__ == "__main__":
    main()
