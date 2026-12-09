#!/bin/sh
# Build demo/demo.mp4 (about 105 seconds) from demo/shots/*.png + title/end cards.
# Captions are short on-screen lines; no audio (screen-share style demo).
set -e
cd "$(dirname "$0")"
FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf
FONTB=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
OUT=demo.mp4
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

caption() { # $1 = text, $2 = seconds, $3 = image, $4 = out
  printf '%s' "$1" > "$TMP/cap.txt"
  ffmpeg -y -v error -loop 1 -i "$3" -vf \
    "scale=1280:860:force_original_aspect_ratio=decrease,pad=1280:860:(ow-iw)/2:(oh-ih)/2,setsar=1,drawtext=textfile=$TMP/cap.txt:fontfile=$FONT:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=14:x=(w-text_w)/2:y=h-64" \
    -t "$2" -r 30 -pix_fmt yuv420p -c:v libx264 "$4"
}

card() { # $1 = title, $2 = subtitle, $3 = seconds, $4 = out
  printf '%s' "$1" > "$TMP/t.txt"
  printf '%s' "$2" > "$TMP/s.txt"
  ffmpeg -y -v error -f lavfi -i "color=c=0x1e1b4b:s=1280x860:d=$3" -vf \
    "drawtext=textfile=$TMP/t.txt:fontfile=$FONTB:fontsize=56:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2-30,drawtext=textfile=$TMP/s.txt:fontfile=$FONT:fontsize=24:fontcolor=#c7d2fe:x=(w-text_w)/2:y=(h-text_h)/2+40" \
    -t "$3" -r 30 -pix_fmt yuv420p -c:v libx264 "$4"
}

card "TeachBack" "Learn it by teaching Nova — Ryze Hacks 2026" 5 "$TMP/seg0.mp4"
caption "Most study tools quiz you. TeachBack flips it: you teach the AI." 13 shots/01-home.png "$TMP/seg1.mp4"
caption "Pick a topic — six school subjects, or your own key points." 11 shots/02-topic.png "$TMP/seg2.mp4"
caption "Explain in your own words. Nova checks every key idea — and finds the gaps." 18 shots/03-first-answer.png "$TMP/seg3.mp4"
caption "Answer Nova's questions and watch the gaps close." 13 shots/04-second-answer.png "$TMP/seg4.mp4"
caption "Your mastery map: covered, shaky, missing — plus the misconceptions it caught." 15 shots/05-map.png "$TMP/seg5.mp4"
caption "A 3-question quiz on your weakest spots." 11 shots/06-quiz-2.png "$TMP/seg6.mp4"
caption "3 out of 3 — and a reminder to teach it again tomorrow." 10 shots/07-quiz-done.png "$TMP/seg7.mp4"
card "TeachBack" "On-device AI · No account · No data leaves your browser" 6 "$TMP/seg8.mp4"

printf "file '%s/seg0.mp4'\nfile '%s/seg1.mp4'\nfile '%s/seg2.mp4'\nfile '%s/seg3.mp4'\nfile '%s/seg4.mp4'\nfile '%s/seg5.mp4'\nfile '%s/seg6.mp4'\nfile '%s/seg7.mp4'\nfile '%s/seg8.mp4'\n" "$TMP" "$TMP" "$TMP" "$TMP" "$TMP" "$TMP" "$TMP" "$TMP" "$TMP" > "$TMP/list.txt"
ffmpeg -y -v error -f concat -safe 0 -i "$TMP/list.txt" -c copy "$OUT"
ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 "$OUT"
ls -la "$OUT"
