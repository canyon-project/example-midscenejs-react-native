#!/usr/bin/env bash
# iOS 冒烟：Release.app（内嵌 bundle，不启 Metro）→ 模拟器 → WDA → Midscene vitest
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
APP_PATH="${IOS_APP_PATH:-${ROOT}/ios/build/Build/Products/Release-iphonesimulator/app.app}"
BUNDLE_ID="${IOS_BUNDLE_ID:-${APP_ID:-com.yourorgname.app}}"
DERIVED_DATA="${IOS_DERIVED_DATA:-${ROOT}/ios/build}"

export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"
export APP_ID="${BUNDLE_ID}"
export IOS_BUNDLE_ID="${BUNDLE_ID}"
export NO_PROXY="127.0.0.1,localhost,::1"
export no_proxy="${NO_PROXY}"
unset ALL_PROXY HTTP_PROXY HTTPS_PROXY all_proxy http_proxy https_proxy || true

# 子进程里的 export 传不回当前 shell。CI 会事先写好 SIM_UDID；本地从脚本输出取回。
ensure_log="$(mktemp)"
set +e
bash "${ROOT}/e2e/scripts/ensure-ios-simulator.sh" | tee "$ensure_log"
ensure_status="${PIPESTATUS[0]}"
set -e
if [[ "$ensure_status" -ne 0 ]]; then
  rm -f "$ensure_log"
  exit "$ensure_status"
fi
if [[ -z "${SIM_UDID:-}" ]]; then
  SIM_UDID="$(sed -n 's/^SIM_UDID=//p' "$ensure_log" | tail -n 1)"
fi
rm -f "$ensure_log"
UDID="${SIM_UDID:?SIM_UDID not set}"
export IOS_SIM_UDID="${UDID}"

build_app() {
  echo "pod install..."
  (
    cd "${ROOT}/ios"
    # CI 用 Gemfile 里的 cocoapods。本机没装 bundle 时退回 PATH 上的 pod。
    if [[ -f "${ROOT}/Gemfile" ]] && bundle check >/dev/null 2>&1; then
      bundle exec pod install
    else
      pod install
    fi
  )

  echo "xcodebuild Release (iphonesimulator)..."
  (
    cd "${ROOT}/ios"
    xcodebuild \
      -workspace app.xcworkspace \
      -scheme app \
      -configuration Release \
      -sdk iphonesimulator \
      -destination "generic/platform=iOS Simulator" \
      -derivedDataPath "${DERIVED_DATA}" \
      CODE_SIGN_IDENTITY="" \
      CODE_SIGNING_REQUIRED=NO \
      CODE_SIGNING_ALLOWED=NO \
      build
  )
}

if [[ ! -d "${APP_PATH}" ]]; then
  if [[ "${SKIP_BUILD:-}" == "1" ]]; then
    echo "缺少 Release.app: ${APP_PATH}" >&2
    exit 1
  fi
  echo "缺少 Release.app，先编译..."
  build_app
fi
[[ -d "${APP_PATH}" ]] || { echo "找不到 ${APP_PATH}" >&2; exit 1; }

echo "安装到模拟器 ${UDID}"
xcrun simctl install "${UDID}" "${APP_PATH}"

bash "${ROOT}/e2e/scripts/start-wda.sh"

export SIM_UDID="${UDID}"
export IOS_APP_PATH="${APP_PATH}"

cd "${ROOT}"
pnpm exec vitest run --config e2e/vitest.config.ts smoke/ios.smoke.test.ts
