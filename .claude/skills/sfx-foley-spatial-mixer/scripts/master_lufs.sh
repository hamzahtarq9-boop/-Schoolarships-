#!/usr/bin/env bash
# master_lufs.sh IN.(mp4|wav) OUT.(mp4|m4a) [I=-14] [TP=-1.2] — two-pass EBU R128 loudness normalisation, video stream copied.
set -euo pipefail
IN=$1; OUT=$2; I=${3:--14}; TP=${4:--1.2}
J=$(ffmpeg -nostdin -hide_banner -i "$IN" -af loudnorm=I=$I:TP=$TP:LRA=11:print_format=json -f null - 2>&1 | sed -n '/{/,/}/p')
g(){ echo "$J" | python3 -c "import sys,json;print(json.load(sys.stdin)['$1'])"; }
F="loudnorm=I=$I:TP=$TP:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true"
if ffprobe -v error -select_streams v -show_entries stream=codec_type -of csv=p=0 "$IN" | grep -q video; then
  ffmpeg -nostdin -v error -y -i "$IN" -c:v copy -af "$F" -c:a aac -b:a 320k -ar 48000 -movflags +faststart "$OUT"
else
  ffmpeg -nostdin -v error -y -i "$IN" -af "$F" -c:a aac -b:a 320k -ar 48000 "$OUT"
fi
ffmpeg -nostdin -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):" | tail -2
