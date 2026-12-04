#!/usr/bin/env bash
# Join a clip rendered in parts (render-final.sh with frame ranges) and give it its sound.
#
#   scripts/join-parts.sh <Composition> <name> <part>...     e.g. scripts/join-parts.sh Laundering 06-laundering p1 p2 p3
#
# The parts are <final>/<name>-<part>-4k.mp4, silent; the sound is rendered on its own
# (scripts/audio.mjs), laid under the joined pictures and mastered. Writes <final>/<name>-4k.mp4.
set -euo pipefail
cd "$(dirname "$0")/.."
COMP=$1
NAME=$2
shift 2
OUT=${PHIFA_FINAL:-/mnt/project-files/phifa-video/final}
mkdir -p out
LIST=out/$NAME-parts.txt
: > "$LIST"
for p in "$@"; do echo "file '$OUT/$NAME-$p-4k.mp4'" >> "$LIST"; done
node scripts/audio.mjs "$COMP" "out/$NAME-audio.wav"
ffmpeg -v error -y -f concat -safe 0 -i "$LIST" -i "out/$NAME-audio.wav" -map 0:v -map 1:a -c:v copy -c:a pcm_s16le -shortest "out/$NAME-joined.mov"
python3 scripts/master.py mix "out/$NAME-joined.mov" "out/$NAME-4k.mp4"
cp "out/$NAME-4k.mp4" "$OUT/$NAME-4k.part"
mv "$OUT/$NAME-4k.part" "$OUT/$NAME-4k.mp4"
echo "done: $OUT/$NAME-4k.mp4"
