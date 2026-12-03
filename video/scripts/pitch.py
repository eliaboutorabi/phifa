"""
Pitch contour of words in a take, to check intonation (a question should rise or peak on its key word).

    python3 pitch.py 01-intro-eli what does topology add?

Prints, for each word of the first run of words that matches, its median pitch (Hz) and the pitch
over its last third, relative to the speaker's median over the take (semitones).
"""
import json
import sys
from pathlib import Path

import numpy as np
import parselmouth

AUDIO = Path(__file__).resolve().parent.parent / "public" / "audio"


def norm(w: str) -> str:
    return "".join(c for c in w.lower() if c.isalnum() or c == "'")


def contour(name: str, words: list[str], audio: Path | None = None):
    meta = json.loads((AUDIO / f"{name}.json").read_text())
    W = meta["words"]
    src = audio or AUDIO / f"{name}.mp3"
    snd = parselmouth.Sound(str(src))
    pitch = snd.to_pitch_ac(time_step=0.01, pitch_floor=110, pitch_ceiling=480)
    f0 = pitch.selected_array["frequency"]
    t = pitch.xs()
    voiced = f0 > 0
    ref = np.median(f0[voiced])
    st = lambda hz: 12 * np.log2(hz / ref)
    target = [norm(w) for w in words]
    seq = [norm(w["w"]) for w in W]
    for i in range(len(seq) - len(target) + 1):
        if seq[i : i + len(target)] == target:
            break
    else:
        raise SystemExit(f"words not found: {words}")
    rows = []
    for w in W[i : i + len(target)]:
        m = (t >= w["t0"]) & (t <= w["t1"]) & voiced
        tail = (t >= w["t0"] + 2 * (w["t1"] - w["t0"]) / 3) & (t <= w["t1"]) & voiced
        med = st(np.median(f0[m])) if m.any() else float("nan")
        end = st(np.median(f0[tail])) if tail.any() else float("nan")
        peak = st(np.max(f0[m])) if m.any() else float("nan")
        rows.append((w["w"], w["t0"], w["t1"], med, peak, end))
    return ref, rows


if __name__ == "__main__":
    name, *words = sys.argv[1:]
    ref, rows = contour(name, words)
    print(f"{name}: speaker median {ref:.0f} Hz; semitones relative to it")
    for w, t0, t1, med, peak, end in rows:
        print(f"  {w:12s} {t0:6.2f}-{t1:5.2f}  median {med:+5.1f}  peak {peak:+5.1f}  last third {end:+5.1f}")
