"""
Loudness for the series, with ffmpeg.

  python3 master.py take 01-intro-eli    # public/audio/01-intro-eli.mp3 -> .wav, voice at -16 LUFS
  python3 master.py music 01-intro-music-plan23 01-intro-music   # score -> 01-intro-music.wav at -20 LUFS
  python3 master.py mix out/a.mp4 out/b.mp4   # whole mix to -14 LUFS, true peak -1 dBTP, video copied

ELI's takes arrive quiet (about -35 LUFS, peaks near -10 dBFS), so a take is levelled once, with a
gentle speech compressor and a linear two-pass loudnorm, before the timeline uses it. The take keeps
its length and timing, so the word timings in its .json stay valid. Scores are set to -20 LUFS, so
the gains a clip gives its music mean the same thing in every clip. The rendered clip is then set to
YouTube's reference loudness, again linearly, so nothing pumps.
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "public" / "audio"


def measure(src: Path, pre: str, target: str) -> dict:
    """First loudnorm pass: the measured loudness of src after the filters in pre."""
    af = (pre + "," if pre else "") + f"loudnorm={target}:print_format=json"
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(src), "-af", af, "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    err = r.stderr
    return json.loads(err[err.rindex("{"): err.rindex("}") + 1])


def second(m: dict, target: str) -> str:
    return (
        f"loudnorm={target}:linear=true"
        f":measured_I={m['input_i']}:measured_TP={m['input_tp']}"
        f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
        f":offset={m['target_offset']}"
    )


def take(name: str) -> None:
    # a spliced take (splice.py) is a .flac; a fresh one from narrate.py an .mp3
    src = next(f for f in (AUDIO / f"{name}.flac", AUDIO / f"{name}.mp3") if f.exists())
    out = AUDIO / f"{name}.wav"
    # a soft 3:1 above -28 dBFS evens the phrases; the high-pass takes out rumble below the voice
    pre = "highpass=f=70,acompressor=threshold=-28dB:ratio=3:attack=8:release=180:makeup=1"
    target = "I=-16:TP=-1.5:LRA=11"
    m = measure(src, pre, target)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", pre + "," + second(m, target),
         "-ar", "44100", "-c:a", "pcm_s16le", str(out)],
        check=True,
    )
    after = measure(out, "", target)
    print(f"{out.relative_to(ROOT)}: {m['input_i']} -> {after['input_i']} LUFS, true peak {after['input_tp']} dBTP")


def music(name: str, out_name: str) -> None:
    src = AUDIO / f"{name}.mp3"
    out = AUDIO / f"{out_name}.wav"
    target = "I=-20:TP=-2:LRA=20"
    m = measure(src, "", target)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", second(m, target),
         "-ar", "44100", "-c:a", "pcm_s16le", str(out)],
        check=True,
    )
    after = measure(out, "", target)
    print(f"{out.relative_to(ROOT)}: {m['input_i']} -> {after['input_i']} LUFS, true peak {after['input_tp']} dBTP")


def mix(src: str, dst: str) -> None:
    target = "I=-14:TP=-1:LRA=11"
    m = measure(Path(src), "", target)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", src, "-map", "0", "-c:v", "copy",
         "-af", second(m, target) + ",aresample=48000", "-c:a", "aac", "-b:a", "320k",
         "-movflags", "+faststart", dst],
        check=True,
    )
    after = measure(Path(dst), "", target)
    print(f"{dst}: {m['input_i']} -> {after['input_i']} LUFS, true peak {after['input_tp']} dBTP")


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "take":
        take(sys.argv[2])
    elif len(sys.argv) >= 3 and sys.argv[1] == "music":
        music(sys.argv[2], sys.argv[3] if len(sys.argv) >= 4 else sys.argv[2])
    elif len(sys.argv) >= 4 and sys.argv[1] == "mix":
        mix(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
