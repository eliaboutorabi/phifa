#!/usr/bin/env bash
# Render one clip in 4K (3840x2160, 60 fps), master its sound, and copy it to the project files.
#
#   scripts/render-final.sh <Composition> <name>      e.g. scripts/render-final.sh Laundering 06-laundering
#   scripts/render-final.sh <Composition> <name> <first>-<last>
#
# With a frame range it renders only those frames, without sound and unmastered, so a long clip can
# be split across machines; scripts/join-parts.sh puts the parts back together with the clip's sound.
#
# Generated audio and images are git-ignored; a fresh checkout takes the ones it lacks from the
# archive in the project files (phifa-video/media/). The result goes to phifa-video/final/<name>-4k.mp4.
set -euo pipefail
cd "$(dirname "$0")/.."
COMP=$1
NAME=$2
FRAMES=${3:-}
MEDIA=${PHIFA_MEDIA:-/mnt/project-files/phifa-video/media}
OUT=${PHIFA_FINAL:-/mnt/project-files/phifa-video/final}

# several containers can share the work: skip a clip that is done or being rendered elsewhere
mkdir -p "$OUT"
LOCK="$OUT/$NAME-4k.rendering"
if [ -e "$OUT/$NAME-4k.mp4" ]; then echo "already done: $OUT/$NAME-4k.mp4"; exit 0; fi
if [ -e "$LOCK" ] && [ -n "$(find "$LOCK" -mmin -240)" ]; then echo "being rendered elsewhere: $(cat "$LOCK")"; exit 0; fi
echo "$(hostname) $(date -u +%FT%TZ)" > "$LOCK"
trap 'rm -f "$LOCK"' EXIT

for f in $(grep -rhoE "['\"](audio|images)/[^'\"]+\.(wav|png)['\"]" src | tr -d "'\"" | sort -u); do
	[ -e "public/$f" ] || cp "$MEDIA/$f" "public/$f"
done
[ -d node_modules ] || npm ci --no-audit --no-fund

B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
ARGS=()
[ -x "$B" ] && ARGS+=(--browser-executable="$B")
mkdir -p out
if [ -n "$FRAMES" ]; then
	npx remotion render src/index.ts "$COMP" "out/$NAME-4k.mp4" --scale=2 --concurrency="$(nproc)" --frames="$FRAMES" --muted "${ARGS[@]}" --log=error
else
	npx remotion render src/index.ts "$COMP" "out/$NAME-4k-raw.mp4" --scale=2 --concurrency="$(nproc)" "${ARGS[@]}" --log=error
	python3 scripts/master.py mix "out/$NAME-4k-raw.mp4" "out/$NAME-4k.mp4"
fi
cp "out/$NAME-4k.mp4" "$OUT/$NAME-4k.part"
mv "$OUT/$NAME-4k.part" "$OUT/$NAME-4k.mp4"
echo "done: $OUT/$NAME-4k.mp4"
