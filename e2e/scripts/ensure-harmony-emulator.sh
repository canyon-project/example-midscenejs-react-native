#!/usr/bin/env bash
# 确保有一台鸿蒙模拟器在线
set -euo pipefail

export TMPDIR="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
export HDC_SERVER_PORT="${HDC_SERVER_PORT:-7035}"

DEVECO_HOME="${DEVECO_HOME:-/Applications/DevEco-Studio.app}"
COMMAND_LINE_TOOLS="${COMMAND_LINE_TOOLS:-}"
IMAGE_ROOT="${IMAGE_ROOT:-${TMPDIR}/harmony-emulator-sdk}"
INSTANCE_PATH="${HARMONY_INSTANCE_PATH:-}"
EMULATOR_NAME="${EMULATOR_NAME:-Phone70}"
EMU_HDC_PORT="${EMU_HDC_PORT:-10000}"

EMU_BIN="${EMU_BIN:-}"
if [[ -z "${EMU_BIN}" ]]; then
  for c in \
    ${COMMAND_LINE_TOOLS:+"${COMMAND_LINE_TOOLS}/emulator/Emulator.app/Contents/emulator/Emulator"} \
    "${DEVECO_HOME}/Contents/tools/emulator/Emulator"; do
    if [[ -n "${c}" && -x "${c}" ]]; then
      EMU_BIN="${c}"
      break
    fi
  done
fi

if [[ -z "${HDC:-}" ]]; then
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
[[ -n "${HDC}" && -x "${HDC}" ]] || { echo "找不到 hdc（请安装 DevEco / command-line-tools，或设置 HDC）" >&2; exit 1; }
export PATH="$(dirname "${HDC}"):${PATH}"
export HDC

hdc_list() {
  "${HDC}" list targets 2>/dev/null | tr -d '\r' | awk 'NF && $1 != "[Empty]" {print $1; exit}'
}

TARGET="$(hdc_list || true)"
if [[ -n "${TARGET}" ]]; then
  echo "已有鸿蒙设备在线: ${TARGET}"
  "${HDC}" list targets -v || true
  exit 0
fi

if [[ "${CI:-}" == "true" || "${SKIP_EMULATOR_START:-}" == "1" ]]; then
  echo "CI/SKIP_EMULATOR_START 下未检测到鸿蒙设备" >&2
  exit 1
fi

[[ -x "${EMU_BIN}" ]] || { echo "找不到鸿蒙 Emulator: ${EMU_BIN:-（未设置）}" >&2; exit 1; }
mkdir -p "${IMAGE_ROOT}" "${TMPDIR}"
if [[ ! -e "${IMAGE_ROOT}/default" && -d "${DEVECO_HOME}/Contents/sdk/default" ]]; then
  ln -sfn "${DEVECO_HOME}/Contents/sdk/default" "${IMAGE_ROOT}/default"
fi
mkdir -p "${HOME}/Library/Huawei"
ln -sfn "${IMAGE_ROOT}" "${HOME}/Library/Huawei/Sdk"

yes | "${EMU_BIN}" -license accept >/dev/null 2>&1 || true
"${EMU_BIN}" -config -imageRoot "${IMAGE_ROOT}" >/dev/null 2>&1 || true

LOG="${TMPDIR}/harmony-emulator.log"
echo "启动鸿蒙模拟器: ${EMULATOR_NAME}"
START_ARGS=(-start "${EMULATOR_NAME}" -imageRoot "${IMAGE_ROOT}" -hdcPort "${EMU_HDC_PORT}")
if [[ -n "${INSTANCE_PATH}" && -d "${INSTANCE_PATH}" ]]; then
  START_ARGS+=(-instancePath "${INSTANCE_PATH}")
fi
nohup "${EMU_BIN}" "${START_ARGS[@]}" >"${LOG}" 2>&1 &
echo "emulator pid=$! log=${LOG}"

for _ in $(seq 1 90); do
  TARGET="$(hdc_list || true)"
  if [[ -n "${TARGET}" ]]; then
    echo "鸿蒙模拟器已在线: ${TARGET}"
    exit 0
  fi
  sleep 2
done

echo "鸿蒙模拟器启动超时" >&2
tail -n 80 "${LOG}" >&2 || true
exit 1
