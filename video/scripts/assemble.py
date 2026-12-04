"""Join the clips into the full video, with chapter marks.

    python3 scripts/assemble.py                       # the 4K clips in the project files
    python3 scripts/assemble.py --rough               # the 1080p rough cuts, to check the joins quickly

The pictures are copied, not re-encoded; the sound is decoded and encoded once more as one AAC
track, so the joins are seamless. Each clip is already mastered (master.py mix: -14 LUFS, -1 dBTP),
so the whole is too. Writes the MP4 with chapters, and chapters.txt with the timestamps for a
YouTube description. Eleo's title stings (scripts/sting.sh) open and close the 4K video; they
belong to the first and last chapters, since YouTube wants every chapter to last 10 s or more.
"""

import argparse
import json
import subprocess
import tempfile
from pathlib import Path

DIR = Path("/mnt/project-files/phifa-video")
CLIPS = [  # (4K file, rough cut, chapter title); a sting has no rough cut and no chapter of its own
    ("final/00-intro-sting-4k.mp4", None, None),
    ("intro-4k.mp4", "intro-rough-cut-1080p.mp4", "Introduction"),
    ("final/02-tools-4k.mp4", "tools-rough-cut-1080p.mp4", "The tools"),
    ("final/03-markets-4k.mp4", "markets-rough-cut-1080p.mp4", "Markets (Study 1)"),
    ("final/04-fraud-4k.mp4", "fraud-rough-cut-1080p.mp4", "Fraud and failure (Studies 2 and 3)"),
    ("final/05-network-4k.mp4", "network-rough-cut-1080p.mp4", "Payment networks (Study 4)"),
    ("final/06-laundering-4k.mp4", "laundering-rough-cut-1080p.mp4", "Laundering rings (Study 5)"),
    ("final/07-meaning-4k.mp4", "meaning-rough-cut-1080p.mp4", "What it means"),
    ("final/08-outro-sting-4k.mp4", None, None),
]
TITLE = "What does topology add? Topological data analysis in finance and accounting"


def probe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,r_frame_rate,time_base,duration",
         "-of", "json", str(path)],
        check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def stamp(s: float) -> str:
    s = int(s)
    return f"{s // 60}:{s % 60:02d}" if s < 3600 else f"{s // 3600}:{s // 60 % 60:02d}:{s % 60:02d}"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--rough", action="store_true")
    ap.add_argument("--dir", type=Path, default=DIR)
    ap.add_argument("--out", type=Path)
    # the project files take files up to 500 MiB: at 192 kbps the 4K video stays under it
    ap.add_argument("--audio-bitrate", default="192k")
    a = ap.parse_args()
    clips = [c for c in CLIPS if not (a.rough and c[1] is None)]
    files = [a.dir / (r if a.rough else f) for f, r, _ in clips]
    missing = [str(p) for p in files if not p.exists()]
    if missing:
        raise SystemExit("missing: " + ", ".join(missing))
    out = a.out or a.dir / ("phifa-video-rough-1080p.mp4" if a.rough else "phifa-what-does-topology-add-4k.mp4")

    infos = [probe(p) for p in files]
    sizes = {(s["width"], s["height"], s["r_frame_rate"], s["time_base"]) for i in infos for s in i["streams"] if s["codec_type"] == "video"}
    if len(sizes) != 1:
        raise SystemExit(f"clips differ in size, frame rate or time base: {sizes}")
    starts, t = [], 0.0
    for i in infos:
        starts.append(t)
        t += float(i["format"]["duration"])
    total = t
    # chapters: a clip without a title joins the next chapter if it comes first, else the one before
    titled = [k for k, c in enumerate(clips) if c[2]]
    chapters = []
    for j, k in enumerate(titled):
        s0 = 0.0 if j == 0 else starts[k]
        s1 = starts[titled[j + 1]] if j + 1 < len(titled) else total
        chapters.append((s0, s1, clips[k][2]))

    with tempfile.TemporaryDirectory() as tmp:
        lst = Path(tmp) / "list.txt"
        lst.write_text("".join(f"file '{p}'\n" for p in files))
        meta = Path(tmp) / "meta.txt"
        lines = [";FFMETADATA1", f"title={TITLE}"]
        for k, (s0, s1, name) in enumerate(chapters):
            lines += ["[CHAPTER]", "TIMEBASE=1/1000", f"START={round(s0 * 1000)}", f"END={round(s1 * 1000)}", f"title={name}"]
        meta.write_text("\n".join(lines) + "\n")
        part = out.with_suffix(".part.mp4")
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-i", str(meta),
             "-map", "0:v", "-map", "0:a", "-map_metadata", "1", "-map_chapters", "1",
             "-c:v", "copy", "-c:a", "aac", "-b:a", a.audio_bitrate, "-ar", "48000",
             "-movflags", "+faststart", str(part)],
            check=True)
        part.rename(out)

    chap = out.with_name(out.stem + "-chapters.txt")
    chap.write_text("".join(f"{stamp(s0)} {name}\n" for s0, _, name in chapters))
    info = probe(out)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    au = next(s for s in info["streams"] if s["codec_type"] == "audio")
    print(f"wrote {out}: {stamp(float(info['format']['duration']))} "
          f"(video {float(v['duration']):.2f} s, audio {float(au['duration']):.2f} s, sum of clips {total:.2f} s)")
    print(chap.read_text(), end="")


if __name__ == "__main__":
    main()
