#!/bin/bash
# Installs ffmpeg if it is missing. A slow package server is dropped after a minute and asked again.
command -v ffmpeg >/dev/null && exit 0
O="-qq -o Acquire::http::Timeout=15 -o Acquire::Retries=2"
for i in 1 2 3 4; do
  sudo timeout 60 apt-get $O update && sudo timeout 60 apt-get $O install -y --download-only ffmpeg >/dev/null && sudo apt-get $O install -y ffmpeg >/dev/null && exit 0
  sleep 3
done
exit 1
