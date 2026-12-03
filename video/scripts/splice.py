"""
Replace one sentence of a take with re-recorded pieces (from retake.py) and write a new take.

    python3 splice.py 01-intro-eli 2 01-intro-eli-s2-22 01-intro-eli-s2-41 --out 01-intro-eli2

Sentence 2 counts from 0. The cut is made in the silences around the sentence (as narration.ts cuts
a take), each piece is trimmed to its words, matched in level to the sentence it replaces, and the
pieces are set one after another with a short silence. Writes public/audio/<out>.flac and
<out>.json, with the word timings of the whole new take; master.py take <out> levels it.
"""
import argparse
import json
import re
import subprocess
from pathlib import Path

import numpy as np

AUDIO = Path(__file__).resolve().parent.parent / "public" / "audio"
SR = 44100


def load(name: str) -> np.ndarray:
    """The raw take: a spliced .flac or ElevenLabs' .mp3, never the levelled .wav of master.py."""
    for ext in ("flac", "mp3"):
        f = AUDIO / f"{name}.{ext}"
        if f.exists():
            r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                               capture_output=True, check=True)
            return np.frombuffer(r.stdout, dtype=np.float32).copy()
    raise SystemExit(f"no audio for {name}")


def speech_rms(x: np.ndarray) -> float:
    """RMS over 20 ms frames within 30 dB of the loudest, i.e. over the speech."""
    n = SR // 50
    fr = x[: len(x) // n * n].reshape(-1, n)
    e = np.sqrt((fr**2).mean(1) + 1e-12)
    keep = e > e.max() * 10 ** (-30 / 20)
    return float(np.sqrt((e[keep] ** 2).mean()))


def sentences_of(words: list[dict]) -> list[tuple[int, int]]:
    ends = [i for i, w in enumerate(words) if re.search(r"[.?!…][\"”’]?$", w["w"]) and i < len(words) - 1]
    out, a = [], 0
    for b in ends + [len(words) - 1]:
        out.append((a, b))
        a = b + 1
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("take")
    ap.add_argument("k", type=int)
    ap.add_argument("pieces", nargs="+")
    ap.add_argument("--out", required=True)
    ap.add_argument("--gap", type=float, default=0.3, help="silence between pieces (s)")
    a = ap.parse_args()
    meta = json.loads((AUDIO / f"{a.take}.json").read_text())
    W = meta["words"]
    x = load(a.take)
    sa, sb = sentences_of(W)[a.k]
    cut0 = 0.0 if sa == 0 else (W[sa - 1]["t1"] + W[sa]["t0"]) / 2
    cut1 = len(x) / SR if sb == len(W) - 1 else (W[sb]["t1"] + W[sb + 1]["t0"]) / 2
    old = x[int(cut0 * SR) : int(cut1 * SR)]
    target = speech_rms(old)
    # silence kept on each side of the new sentence: as much as the old sentence had
    lead = W[sa]["t0"] - cut0
    tail = cut1 - W[sb]["t1"]
    parts, new_words, t = [], [], 0.0
    parts.append(np.zeros(int(lead * SR), np.float32))
    t += lead
    for j, name in enumerate(a.pieces):
        pm = json.loads((AUDIO / f"{name}.json").read_text())
        pw = pm["words"]
        y = load(name)
        s0, s1 = max(0.0, pw[0]["t0"] - 0.04), min(len(y) / SR, pw[-1]["t1"] + 0.08)
        seg = y[int(s0 * SR) : int(s1 * SR)] * (target / speech_rms(y))
        f = int(0.01 * SR)
        seg[:f] *= np.linspace(0, 1, f)
        seg[-f:] *= np.linspace(1, 0, f)
        new_words += [{"w": w["w"], "t0": t + w["t0"] - s0, "t1": t + w["t1"] - s0} for w in pw]
        parts.append(seg.astype(np.float32))
        t += len(seg) / SR
        if j < len(a.pieces) - 1:
            parts.append(np.zeros(int(a.gap * SR), np.float32))
            t += a.gap
    parts.append(np.zeros(int(tail * SR), np.float32))
    t += tail
    mid = np.concatenate(parts)
    shift = cut0 + t - cut1
    out = np.concatenate([x[: int(cut0 * SR)], mid, x[int(cut1 * SR) :]])
    words = (
        W[:sa]
        + [{"w": w["w"], "t0": round(cut0 + w["t0"], 4), "t1": round(cut0 + w["t1"], 4)} for w in new_words]
        + [{"w": w["w"], "t0": round(w["t0"] + shift, 4), "t1": round(w["t1"] + shift, 4)} for w in W[sb + 1 :]]
    )
    text = " ".join(w["w"] for w in words)
    dst = AUDIO / f"{a.out}.flac"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-c:a", "flac", "-sample_fmt", "s16", str(dst)], input=out.tobytes(), check=True)
    new = {**meta, "text": text, "words": words, "duration": words[-1]["t1"],
           "spliced": {"from": a.take, "sentence": a.k, "pieces": a.pieces}}
    (AUDIO / f"{a.out}.json").write_text(json.dumps(new, indent=1))
    print(f"wrote {dst.name}: sentence {a.k} ({' '.join(w['w'] for w in W[sa:sb+1])!r}) -> "
          f"{' '.join(w['w'] for w in new_words)!r}; later words move {shift:+.2f} s")


if __name__ == "__main__":
    main()
