#!/usr/bin/env bash
# 把 RNOH hvigor 插件 tgz 拷到短路径，避免 CI 长 workspace 触发 ENAMETOOLONG。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$(ls -1 "$ROOT"/node_modules/@react-native-oh/react-native-harmony-cli/harmony/rnoh-hvigor-plugin-*.tgz 2>/dev/null | head -n 1 || true)"
DEST_DIR="$ROOT/harmony/hvigor/plugins"
DEST="$DEST_DIR/rnoh.tgz"

if [[ -z "${SRC}" || ! -f "${SRC}" ]]; then
  echo "未找到 rnoh-hvigor-plugin-*.tgz，请先 pnpm install" >&2
  exit 1
fi

mkdir -p "$DEST_DIR"
cp -f "$SRC" "$DEST"
echo "已准备 $DEST（来自 $(basename "$SRC")）"
