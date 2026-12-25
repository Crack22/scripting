#!/bin/sh
# SkyDeck 打包：downloads/SkyDeck-<版本>.zip 与 SkyDeck-latest.zip
# zip 内容：index.tsx / widget.tsx / live_activity.tsx（日落倒计时注册）/ script.json / README.md / lib/
set -eu
cd "$(dirname "$0")/.."
VERSION=$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' script.json | head -1)
OUT="../../downloads/SkyDeck-${VERSION}.zip"
rm -f "$OUT" "../../downloads/SkyDeck-latest.zip"
zip -r "$OUT" index.tsx widget.tsx live_activity.tsx script.json README.md lib -x '*.DS_Store' >/dev/null
cp "$OUT" "../../downloads/SkyDeck-latest.zip"
echo "packed $OUT"
unzip -l "$OUT"
