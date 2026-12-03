"""Transcribe a stretch of a take with ElevenLabs speech-to-text, to check how a word was said.

    python3 video/scripts/hear.py public/audio/04-fraud-eli.mp3 154.5 156.2

Cuts [start, end] seconds with ffmpeg and prints what Scribe hears. A word the transcript spells
differently (\"awk\" for AUC, say) was probably pronounced that way. The key is read by keys.py.
"""

from __future__ import annotations

import subprocess
import sys
import tempfile

import requests

from keys import key


def main() -> None:
    src, a, b = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
    with tempfile.NamedTemporaryFile(suffix=".mp3") as f:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(a), "-to", str(b), "-i", src, "-c:a", "libmp3lame", "-b:a", "128k", f.name], check=True)
        r = requests.post(
            "https://api.elevenlabs.io/v1/speech-to-text",
            headers={"xi-api-key": key("ELEVENLABS_API_KEY")},
            data={"model_id": "scribe_v1", "language_code": "en", "tag_audio_events": "false"},
            files={"file": ("clip.mp3", open(f.name, "rb"), "audio/mpeg")},
            timeout=120,
        )
    if not r.ok:
        raise SystemExit(f"ElevenLabs error {r.status_code}: {r.text[:300]}")
    print(r.json().get("text", ""))


if __name__ == "__main__":
    main()
