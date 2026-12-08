#!/usr/bin/env bash
# Master and export a video: two-pass loudnorm of the VO to -16 LUFS / -1 dBTP, then
# H.264 High, 1920x1080, 30 fps, yuv420p, AAC 192k, +faststart.
# usage: video/finalize.sh <video-in> <vo.wav> <out.mp4> <crf>
set -euo pipefail
in="$1"; vo="$2"; out="$3"; crf="$4"
target="I=-16:TP=-1:LRA=11"
stats=$(ffmpeg -hide_banner -nostats -i "$vo" -af "loudnorm=$target:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
get() { python3 -c "import json,sys; print(json.loads(sys.stdin.read())['$1'])" <<<"$stats"; }
af="loudnorm=$target:measured_I=$(get input_i):measured_TP=$(get input_tp):measured_LRA=$(get input_lra):measured_thresh=$(get input_thresh):offset=$(get target_offset):linear=true,aresample=48000"
ffmpeg -hide_banner -v error -y -i "$in" -i "$vo" -map 0:v:0 -map 1:a:0 \
  -c:v libx264 -profile:v high -preset slow -crf "$crf" -pix_fmt yuv420p -r 30 \
  -af "$af" -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart -shortest "$out"
ffmpeg -hide_banner -nostats -i "$out" -af "loudnorm=$target:print_format=summary" -f null - 2>&1 | grep -E "Input Integrated|Input True Peak"
