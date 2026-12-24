#!/usr/bin/env bash
# interp60.sh IN.mp4 OUT.mp4 [start] [dur] — optical-flow interpolation to 60 fps (optionally only a segment).
set -euo pipefail
IN=$1; OUT=$2; SS=${3:-}; T=${4:-}
ARGS=(); [ -n "$SS" ] && ARGS+=(-ss "$SS"); [ -n "$T" ] && ARGS+=(-t "$T")
ffmpeg -nostdin -v error -y "${ARGS[@]}" -i "$IN" -vf "minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1" \
  -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -c:a copy "$OUT"
ffprobe -v error -show_entries stream=r_frame_rate,width,height -of csv=p=0 "$OUT" | head -1
