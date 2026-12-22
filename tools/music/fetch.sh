#!/bin/bash
# 録音素材を取り込む（約4.3GB）。 使い方: bash tools/music/fetch.sh 置き場所
# このあと: export MUSIC_SAMPLES=置き場所; python3 tools/music/rare.py（ほかに post delivery big boss）
# 要るもの: git, ffmpeg, fluidsynth, FluidR3_GM.sf2（Debian: apt install fluidsynth fluid-soundfont-gm）, Python の numpy scipy soundfile numba
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; dest="${1:?置き場所を書いてください}"; mkdir -p "$dest"
get() { # 名前 URL コミット 一覧
  [ -d "$dest/$1/.git" ] || git clone --filter=blob:none --no-checkout "$2" "$dest/$1"
  git -C "$dest/$1" sparse-checkout init --no-cone
  git -C "$dest/$1" sparse-checkout set --stdin < "$here/$4"
  git -C "$dest/$1" checkout --quiet "$3"
}
get vsco https://github.com/sgossner/VSCO-2-CE.git 440300901dfe9275fd84e0b7763af1f8443ae62e vsco.txt   # CC0 1.0
get vcsl https://github.com/sgossner/VCSL.git c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e vcsl.txt        # CC0 1.0
