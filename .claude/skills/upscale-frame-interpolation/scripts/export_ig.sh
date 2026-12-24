#!/usr/bin/env bash
# export_ig.sh IN OUT [crf=16] — Instagram/Shorts/TikTok 1080x1920 export with Rec.709 tags + QC print.
set -euo pipefail
IN=$1; OUT=$2; CRF=${3:-16}
ffmpeg -nostdin -v error -y -i "$IN" -vf "scale=1080:1920:flags=lanczos:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2" \
  -c:v libx264 -profile:v high -preset slow -crf "$CRF" -maxrate 20M -bufsize 40M -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 320k -ar 48000 -movflags +faststart "$OUT"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration,size -of compact "$OUT"
