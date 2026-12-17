#!/bin/sh
# 영상 내보내기 검증용 시험 클립 세 개. app/ 폴더에서 실행한다
set -e
FONT=assets/fonts/Pretendard-Regular.otf
OUT=assets/video
mkdir -p "$OUT"

# 이름 너비 높이 배경색 숫자 주파수
make_clip() {
  name=$1 w=$2 h=$3 color=$4 label=$5 freq=$6
  short=$(( w < h ? w : h ))
  d=$(( short * 40 / 100 ))
  ffmpeg -y -v error \
    -f lavfi -i "color=c=$color:s=${w}x${h}:r=30:d=5" \
    -f lavfi -i "color=c=white:s=${d}x${d}:r=30:d=5,format=rgba,geq=r=255:g=255:b=255:a='if(lte(hypot(X-W/2,Y-H/2),W/2),255,0)'" \
    -f lavfi -i "sine=frequency=$freq:sample_rate=44100:duration=5" \
    -filter_complex "[0][1]overlay=(W-w)/2:(H-h)/2,drawtext=fontfile=$FONT:text=$label:fontsize=$(( d * 3 / 4 )):fontcolor=black:x=(w-text_w)/2:y=(h-text_h)/2[v];[2]aformat=channel_layouts=stereo[a]" \
    -map "[v]" -map "[a]" \
    -c:v libx264 -pix_fmt yuv420p -profile:v high -r 30 -g 30 \
    -c:a aac -b:a 128k -ar 44100 -ac 2 \
    -t 5 -movflags +faststart "$OUT/$name.mp4"
}

make_clip clip1 1080 1920 red 1 440
make_clip clip2 1920 1080 green 2 660
make_clip clip3 1080 2400 blue 3 880
