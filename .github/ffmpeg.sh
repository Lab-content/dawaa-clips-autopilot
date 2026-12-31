#!/bin/bash
# Installs ffmpeg if it is missing: the package server first, and if it is slow, the ready-made build from GitHub.
command -v ffmpeg >/dev/null && exit 0
O="-qq -o Acquire::http::Timeout=15 -o Acquire::Retries=1"
packages() { sudo timeout 45 apt-get $O update && sudo timeout 60 apt-get $O install -y --download-only ffmpeg >/dev/null && sudo apt-get $O install -y ffmpeg >/dev/null; }
build() {
  local d; d=$(mktemp -d)
  curl -fsSL --retry 3 --connect-timeout 15 --max-time 180 -o "$d/f.tar.xz" https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-gpl.tar.xz &&
    tar -xJf "$d/f.tar.xz" -C "$d" --strip-components=1 && sudo install "$d/bin/ffmpeg" "$d/bin/ffprobe" /usr/local/bin/
}
if [ "$1" != build ]; then packages && exit 0; echo "the package server is slow, taking the build from GitHub"; fi
build || packages || exit 1
ffmpeg -hide_banner -version | head -1
