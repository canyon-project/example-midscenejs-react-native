#!/usr/bin/env bash
# 用 xcodebuild test-without-building 拉起 WDA HTTP 服务（供 @midscene/ios）
set -euo pipefail

export NO_PROXY="127.0.0.1,localhost,::1"
export no_proxy="${NO_PROXY}"
unset ALL_PROXY HTTP_PROXY HTTPS_PROXY all_proxy http_proxy https_proxy || true

PORT="${MIDSCENE_WDA_PORT:-8100}"
TMP_BASE="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
WDA_ROOT="${WDA_ROOT:-${TMP_BASE}/WebDriverAgent}"
WDA_DERIVED_DATA="${WDA_DERIVED_DATA:-${TMP_BASE}/wda-derived}"
UDID="${SIM_UDID:-${IOS_SIM_UDID:-}}"

curl_local() {
  curl --noproxy '*' "$@"
}

if [[ -z "${UDID}" ]]; then
  UDID="$(xcrun simctl list devices booted | grep -oE '[A-F0-9-]{36}' | head -n1 || true)"
fi
if [[ -z "${UDID}" ]]; then
  echo "没有已启动的 iOS 模拟器" >&2
  exit 1
fi

if curl_local -sf "http://127.0.0.1:${PORT}/status" | grep -q '"ready"'; then
  echo "WDA already ready http://127.0.0.1:${PORT}/status"
  exit 0
fi

if [[ ! -d "${WDA_ROOT}/.git" && ! -f "${WDA_ROOT}/WebDriverAgent.xcodeproj/project.pbxproj" ]]; then
  echo "克隆 WebDriverAgent → ${WDA_ROOT}"
  rm -rf "${WDA_ROOT}"
  git clone --depth 1 https://github.com/appium/WebDriverAgent.git "${WDA_ROOT}"
fi

cd "${WDA_ROOT}"

PRODUCT="${WDA_DERIVED_DATA}/Build/Products/Debug-iphonesimulator/WebDriverAgentRunner-Runner.app"
if [[ ! -d "${PRODUCT}" ]]; then
  echo "build-for-testing WDA..."
  xcodebuild \
    -project WebDriverAgent.xcodeproj \
    -scheme WebDriverAgentRunner \
    -destination "id=${UDID}" \
    -derivedDataPath "${WDA_DERIVED_DATA}" \
    build-for-testing \
    > "${TMP_BASE}/wda-build.log" 2>&1
fi

echo "test-without-building WDA on ${UDID} port ${PORT}"
USE_PORT="${PORT}" xcodebuild \
  -project WebDriverAgent.xcodeproj \
  -scheme WebDriverAgentRunner \
  -destination "id=${UDID}" \
  -derivedDataPath "${WDA_DERIVED_DATA}" \
  test-without-building \
  > "${TMP_BASE}/wda-xcodebuild.log" 2>&1 &
echo "WDA xcodebuild pid=$!"

for _ in $(seq 1 90); do
  if curl_local -sf "http://127.0.0.1:${PORT}/status" | grep -q '"ready"'; then
    echo "WDA ready http://127.0.0.1:${PORT}/status"
    exit 0
  fi
  sleep 2
done

echo "WDA 启动超时" >&2
tail -n 60 "${TMP_BASE}/wda-xcodebuild.log" >&2 || true
exit 1
