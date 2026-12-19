#!/usr/bin/env bash
# 예시 클립과 시험 클립의 0.5, 1.5, 2.5, 3.5, 4.5초 장면을 가운데 9:16으로 잘라 120x213 JPG로 뽑는다
# app/ 폴더에서 실행한다: bash scripts/make-sample-thumbs.sh
set -euo pipefail

CROP="crop='if(gt(iw/ih,9/16),trunc(ih*9/16/2)*2,iw)':'if(gt(iw/ih,9/16),ih,trunc(iw*16/9/2)*2)',scale=120:213"

for dir in assets/video/sample assets/video; do
  mkdir -p "$dir/thumbs"
  for n in 1 2 3; do
    for i in 0 1 2 3 4; do
      ffmpeg -y -loglevel error -ss "$i.5" -i "$dir/clip$n.mp4" -frames:v 1 -vf "$CROP" -q:v 3 "$dir/thumbs/clip$n-$i.jpg"
    done
  done
done
