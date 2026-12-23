#!/usr/bin/env bash
# Android 冒烟：Release APK（内嵌 bundle，不启 Metro）→ 模拟器 → Midscene vitest
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
APK="${ANDROID_APK_PATH:-${ROOT}/android/app/build/outputs/apk/release/app-release.apk}"
APP_ID="${ANDROID_APP_ID:-com.yourorgname.app}"

if [[ -z "${ANDROID_HOME:-}" && -z "${ANDROID_SDK_ROOT:-}" ]]; then
  echo "请设置 ANDROID_HOME 或 ANDROID_SDK_ROOT" >&2
  exit 1
fi

export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT}}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
export PATH="${ANDROID_HOME}/emulator:${ANDROID_HOME}/platform-tools:${PATH}"
export ANDROID_APP_ID="${APP_ID}"

bash "${ROOT}/e2e/scripts/ensure-android-emulator.sh"

if [[ ! -f "${APK}" ]]; then
  if [[ "${SKIP_BUILD:-}" == "1" ]]; then
    echo "缺少 Release APK: ${APK}" >&2
    exit 1
  fi
  echo "缺少 Release APK，先打 assembleRelease..."
  (
    cd "${ROOT}/android"
    ./gradlew assembleRelease --console=plain --no-daemon \
      ${REACT_NATIVE_ARCHITECTURES:+-PreactNativeArchitectures=$REACT_NATIVE_ARCHITECTURES}
  )
fi
[[ -f "${APK}" ]] || { echo "找不到 ${APK}" >&2; exit 1; }

# Release 不连 Metro；清掉可能残留的 reverse
adb reverse --remove-all 2>/dev/null || true
adb install -r "${APK}"

cd "${ROOT}"
pnpm exec vitest run --config e2e/vitest.config.ts smoke/android.smoke.test.ts
