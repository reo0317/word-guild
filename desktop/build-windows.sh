#!/bin/bash
# Windows 版（64bit）の ZIP を作る。使い方：bash desktop/build-windows.sh 出力先フォルダ
# Electron の Windows 用の本体を GitHub から取り、resources/app にゲームを入れる。Wine は要らない。
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT=${1:-$ROOT/desktop/out}
VER=33.2.1
mkdir -p "$OUT"; cd "$OUT"
ZIP=electron-v$VER-win32-x64.zip
[ -f "$ZIP" ] || curl -sSL -o "$ZIP" "https://github.com/electron/electron/releases/download/v$VER/$ZIP"
rm -rf KiribarePost && mkdir KiribarePost && cd KiribarePost
unzip -q "../$ZIP"
mv electron.exe KiribarePost.exe
rm -f resources/default_app.asar
APP=resources/app; mkdir -p "$APP/game"
cp "$ROOT/desktop/main.js" "$ROOT/desktop/package.json" "$APP/"
G="$ROOT/products/word-guild"
cp "$G"/*.html "$G"/*.css "$G"/*.mjs "$G"/*.js "$G"/manifest.webmanifest "$APP/game/"
cp -r "$G/guild" "$G/data" "$G/audio" "$APP/game/"
mkdir -p "$APP/game/art"; (cd "$G/art" && tar cf - --exclude=./work .) | (cd "$APP/game/art" && tar xf -)
cp "$ROOT/desktop/README-windows.txt" ./README.txt
cd .. && rm -f KiribarePost-win64.zip && zip -qr KiribarePost-win64.zip KiribarePost
du -sh KiribarePost-win64.zip
