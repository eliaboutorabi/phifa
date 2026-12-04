#!/usr/bin/env bash
# Prepare a short title sting (Eleo's intro or outro) to join the 4K clips without re-encoding them.
#
#   scripts/sting.sh <in.mp4> <out.mp4> [gain dB, default 8]
#
# Converts it to 60 fps (frames repeated), clears the colour and aspect tags the clips do not carry,
# and encodes it with the x264 settings the clips were rendered with, so its SPS and PPS are the
# same bytes as theirs and assemble.py can copy the pictures across the join. The sound is raised
# so its loudest moments sit with the narration's (the stings come in near -24 LUFS).
set -euo pipefail
IN=$1
OUT=$2
GAIN=${3:-8}
X264="cabac=1:ref=5:deblock=1,0,0:partitions=i4x4,i8x8,p8x8,b8x8:me=hex:subme=8:psy=1:psy-rd=1.00,0.00:mixed-refs=1:merange=16:chroma-me=1:trellis=2:8x8dct=1:deadzone-inter=21:deadzone-intra=11:fast-pskip=1:decimate=1:bframes=3:b-pyramid=normal:b-adapt=1:b-bias=0:direct=auto:weightb=1:open-gop=0:weightp=2:keyint=250:min-keyint=25:scenecut=40:rc-lookahead=50:crf=14:mbtree=1:qcomp=0.60:qpmin=0:qpmax=69:qpstep=4:ipratio=1.40:aq-mode=1:aq-strength=1.00"
# whole frames at 60 fps, and the sound cut or padded to the same length
N=$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$IN" | python3 -c "import math,sys; print(math.ceil(float(sys.stdin.read()) * 60 - 1e-6))")
D=$(python3 -c "print($N/60)")
ffmpeg -v error -y -i "$IN" -filter_complex \
	"[0:v]fps=60,setsar=0,setparams=range=unknown:color_primaries=unknown:color_trc=unknown:colorspace=unknown,format=yuv420p[v];[0:a]volume=${GAIN}dB,aresample=48000,atrim=0:$D,apad=whole_dur=$D[a]" \
	-map "[v]" -map "[a]" -frames:v "$N" -c:v libx264 -profile:v high -x264-params "$X264" \
	-c:a aac -b:a 320k -ac 2 -video_track_timescale 90000 -movflags +faststart "$OUT"
echo "wrote $OUT: $N frames ($D s)"
