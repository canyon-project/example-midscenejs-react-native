#!/usr/bin/env bash
# 确保有一台 Android 模拟器在线（CI 里通常已由 emulator-runner 拉起）
set -euo pipefail

if [[ -z "${ANDROID_HOME:-}" && -z "${ANDROID_SDK_ROOT:-}" ]]; then
  echo "请设置 ANDROID_HOME 或 ANDROID_SDK_ROOT" >&2
  exit 1
fi

export ANDROID_HOME="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
export PATH="${ANDROID_HOME}/emulator:${ANDROID_HOME}/platform-tools:${PATH}"

AVD="${ANDROID_AVD_NAME:-Medium_Phone}"

if adb devices | awk 'NR>1 && $2=="device"{found=1} END{exit !found}'; then
  echo "已有 Android 设备在线"
  adb devices -l
  exit 0
fi

if [[ "${CI:-}" == "true" || "${SKIP_EMULATOR_START:-}" == "1" ]]; then
  echo "CI/SKIP_EMULATOR_START 下未检测到设备，请先由流水线启动模拟器" >&2
  adb devices -l >&2 || true
  exit 1
fi

echo "启动 AVD: ${AVD}"
LOG="${TMPDIR:-/tmp}/android-emulator.log"
GPU_MODE="${ANDROID_EMULATOR_GPU:-swiftshader_indirect}"
nohup emulator \
  -avd "${AVD}" \
  -no-snapshot-load \
  -no-snapshot-save \
  -no-boot-anim \
  -gpu "${GPU_MODE}" \
  > "${LOG}" 2>&1 &
echo "emulator pid=$! gpu=${GPU_MODE} log=${LOG}"

adb wait-for-device
for _ in $(seq 1 120); do
  if adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' | grep -qx 1; then
    sleep 3
    echo "Android 模拟器已开机"
    adb devices -l
    exit 0
  fi
  sleep 2
done

echo "Android 模拟器启动超时" >&2
tail -n 80 "${LOG}" >&2 || true
exit 1
