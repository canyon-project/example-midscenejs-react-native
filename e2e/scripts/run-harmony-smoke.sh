#!/usr/bin/env bash
# 鸿蒙冒烟：起模拟器 → 装 release HAP（内嵌 bundle）→ Midscene vitest
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

export TMPDIR="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
export HDC_SERVER_PORT="${HDC_SERVER_PORT:-7035}"
export DEVECO_HOME="${DEVECO_HOME:-/Applications/DevEco-Studio.app}"
export BUILD_MODE="${BUILD_MODE:-release}"
export APP_ID="${APP_ID:-com.yourorgname.app}"

if [[ ! -d "${ROOT}/harmony" ]]; then
  echo "缺少 harmony 工程目录" >&2
  exit 1
fi

bash "${ROOT}/e2e/scripts/ensure-harmony-emulator.sh"

if [[ -z "${HDC:-}" || ! -x "${HDC}" ]]; then
  for c in \
    ${COMMAND_LINE_TOOLS:+"${COMMAND_LINE_TOOLS}/sdk/default/openharmony/toolchains/hdc"} \
    "${DEVECO_HOME}/Contents/sdk/default/openharmony/toolchains/hdc"; do
    if [[ -n "${c}" && -x "${c}" ]]; then
      HDC="${c}"
      break
    fi
  done
fi
HDC="${HDC:-$(command -v hdc || true)}"
[[ -n "${HDC}" && -x "${HDC}" ]] || { echo "找不到 hdc" >&2; exit 1; }
export PATH="$(dirname "${HDC}"):${PATH}"
export HDC

HAP="${HARMONY_HAP_PATH:-}"
if [[ -z "${HAP}" || ! -f "${HAP}" ]]; then
  HAP="$(find "${ROOT}/harmony/entry/build" -name '*.hap' 2>/dev/null | head -n1 || true)"
fi

if [[ -z "${HAP}" || ! -f "${HAP}" ]]; then
  if [[ "${SKIP_BUILD:-}" == "1" ]]; then
    echo "缺少 HAP（已设 SKIP_BUILD=1）" >&2
    exit 1
  fi
  echo "缺少 HAP，先执行 BUILD_MODE=${BUILD_MODE} build:harmony..."
  (cd "${ROOT}" && BUILD_MODE="${BUILD_MODE}" pnpm build:harmony)
  HAP="$(find "${ROOT}/harmony/entry/build" -name '*.hap' | head -n1)"
fi
[[ -n "${HAP}" && -f "${HAP}" ]] || { echo "找不到 HAP" >&2; exit 1; }

echo "安装 ${HAP} (BUILD_MODE=${BUILD_MODE}, APP_ID=${APP_ID})"
"${HDC}" install -r "${HAP}"

cd "${ROOT}"
pnpm exec vitest run --config e2e/vitest.config.ts smoke/harmony.smoke.test.ts
