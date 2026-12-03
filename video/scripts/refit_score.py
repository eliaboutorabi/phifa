"""Refit an existing score to a changed edit, without generating new music.

    python3 scripts/refit_score.py 06-laundering 06-laundering-music-s3 --old-plan a45a279~1 \
        --map "[Real structure]=[The checks]" --map "[One more step]=[The checks]"

When a clip's timing changes after its score was made, the score's sections no longer fall where
the picture turns. This cuts each section of the old score (laid out by the plan at the git revision
--old-plan) to the length the current plan, narration/<clip>.music.json, gives it: a section that
must shrink loses a stretch at a quiet moment late in it, and one that must grow plays a stretch of
itself again, joined by equal-power crossfades. Section edges are kept, so the music still turns
where it did. New sections are matched to old ones by name, or by --map "New=Old"; consecutive new
sections that map to the same old one share its audio. Writes public/audio/<clip>-music-refit.mp3,
to be levelled with `master.py music`.

A stopgap for rough cuts: a generated score (scripts/music.py) is the final one.
"""

from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / "public" / "audio"
SR = 44100
XF = 1.0  # crossfade, s


def load(path: Path) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
        check=True,
        capture_output=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def join(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """a then b, overlapped by an equal-power crossfade."""
    n = min(int(XF * SR), len(a), len(b))
    t = np.linspace(0, np.pi / 2, n)[:, None]
    mid = a[len(a) - n :] * np.cos(t) + b[:n] * np.sin(t)
    return np.concatenate([a[: len(a) - n], mid, b[n:]])


def quiet_point(x: np.ndarray, lo: float, hi: float) -> int:
    """Sample index of the quietest 50 ms between fractions lo and hi of x."""
    hop = int(0.05 * SR)
    a, b = int(lo * len(x)), int(hi * len(x))
    frames = [(np.sqrt(np.mean(x[i : i + hop] ** 2)), i) for i in range(a, max(a + 1, b - hop), hop)]
    return min(frames)[1]


def refit(x: np.ndarray, n: int) -> np.ndarray:
    """Section audio x cut or grown to n samples, edges kept.

    x[:m] is joined to x[s:], with m a quiet moment late in the section: s > m drops a stretch,
    s < m plays one again. Growth beyond m is done in steps.
    """
    xf = int(XF * SR)
    while len(x) != n:
        m = quiet_point(x, 0.55, 0.85)
        s = max(m - xf + (len(x) - n), 0)
        x = join(x[:m], x[s:])
    return x


def plan(text: str) -> list[dict]:
    return json.loads(text)["chunks"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("clip")
    ap.add_argument("score", help="old score in public/audio, without .mp3")
    ap.add_argument("--old-plan", required=True, help="git revision holding the plan the score was made from")
    ap.add_argument("--map", action="append", default=[], help='"New section=Old section"')
    a = ap.parse_args()
    rel = f"video/narration/{a.clip}.music.json"
    old = plan(subprocess.run(["git", "show", f"{a.old_plan}:{rel}"], check=True, capture_output=True, text=True, cwd=ROOT).stdout)
    new = plan((ROOT / "narration" / f"{a.clip}.music.json").read_text())
    alias = dict(m.split("=", 1) for m in a.map)
    x = load(AUDIO / f"{a.score}.mp3")

    edges, t = {}, 0
    for c in old:
        edges[c["text"]] = (round(t * SR / 1000), round((t + c["duration_ms"]) * SR / 1000))
        t += c["duration_ms"]
    groups: list[list] = []
    for c in new:
        src = alias.get(c["text"], c["text"])
        if src not in edges:
            raise SystemExit(f"no old section for {c['text']}; pass --map")
        if groups and groups[-1][0] == src:
            groups[-1][1] += c["duration_ms"]
        else:
            groups.append([src, c["duration_ms"]])

    out, t = [], 0
    for src, ms in groups:
        lo, hi = edges[src]
        n = round((t + ms) * SR / 1000) - round(t * SR / 1000)
        y = refit(x[lo:hi], n)
        print(f"{src:28s} {(hi - lo) / SR:7.2f} s -> {len(y) / SR:7.2f} s")
        out.append(y)
        t += ms
    y = np.concatenate(out)
    dst = AUDIO / f"{a.clip}-music-refit.mp3"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-", "-c:a", "libmp3lame", "-b:a", "320k", str(dst)],
        input=y.astype(np.float32).tobytes(),
        check=True,
    )
    print(f"wrote {dst.name}: {len(y) / SR:.2f} s (plan {t / 1000:.2f} s)")


if __name__ == "__main__":
    main()
