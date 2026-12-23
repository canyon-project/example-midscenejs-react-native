#!/usr/bin/env bash
# CI / 本地：打 Harmony HAP（内嵌 JS bundle），不装设备。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export BUILD_MODE="${BUILD_MODE:-release}"
export HDC_SERVER_PORT="${HDC_SERVER_PORT:-7035}"
export TMPDIR="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
export HVIGOR_USER_HOME="${HVIGOR_USER_HOME:-${TMPDIR}/hvigor-home}"
export DEVECO_HOME="${DEVECO_HOME:-/Applications/DevEco-Studio.app}"

resolve_tools() {
  if [[ -n "${HVIGOR:-}" && -x "${HVIGOR}" && -n "${OHPM:-}" && -x "${OHPM}" ]]; then
    return 0
  fi

  # isaced/setup-ohos：DEVECO_ROOT + PATH 上的 hvigorw/ohpm
  if command -v hvigorw >/dev/null 2>&1 && command -v ohpm >/dev/null 2>&1; then
    HVIGOR="$(command -v hvigorw)"
    OHPM="$(command -v ohpm)"
    if [[ -n "${DEVECO_SDK_HOME:-}" ]]; then
      :
    elif [[ -n "${DEVECO_ROOT:-}" && -d "${DEVECO_ROOT}/sdk" ]]; then
      export DEVECO_SDK_HOME="${DEVECO_ROOT}/sdk"
    fi
    return 0
  fi

  if [[ -n "${DEVECO_ROOT:-}" && -x "${DEVECO_ROOT}/bin/hvigorw" ]]; then
    HVIGOR="${DEVECO_ROOT}/bin/hvigorw"
    OHPM="${DEVECO_ROOT}/bin/ohpm"
    export DEVECO_SDK_HOME="${DEVECO_SDK_HOME:-${DEVECO_ROOT}/sdk}"
    export PATH="${DEVECO_ROOT}/bin:${PATH}"
    return 0
  fi

  if [[ -n "${COMMAND_LINE_TOOLS:-}" && -x "${COMMAND_LINE_TOOLS}/hvigor/bin/hvigorw" ]]; then
    HVIGOR="${COMMAND_LINE_TOOLS}/hvigor/bin/hvigorw"
    OHPM="${COMMAND_LINE_TOOLS}/ohpm/bin/ohpm"
    export DEVECO_SDK_HOME="${COMMAND_LINE_TOOLS}/sdk"
    export PATH="${COMMAND_LINE_TOOLS}/ohpm/bin:${COMMAND_LINE_TOOLS}/hvigor/bin:${PATH}"
    return 0
  fi

  DEVECO_HOME="${DEVECO_HOME:-/Applications/DevEco-Studio.app}"
  if [[ -x "${DEVECO_HOME}/Contents/tools/hvigor/bin/hvigorw" ]]; then
    HVIGOR="${DEVECO_HOME}/Contents/tools/hvigor/bin/hvigorw"
    OHPM="${DEVECO_HOME}/Contents/tools/ohpm/bin/ohpm"
    export DEVECO_SDK_HOME="${DEVECO_HOME}/Contents/sdk"
    export PATH="${DEVECO_HOME}/Contents/tools/ohpm/bin:${DEVECO_HOME}/Contents/tools/hvigor/bin:${PATH}"
    return 0
  fi

  echo "未找到 hvigorw / ohpm。CI 请用 isaced/setup-ohos（hvigor: true），或设置 DEVECO_ROOT / DEVECO_HOME。" >&2
  exit 1
}

resolve_tools
mkdir -p "${HVIGOR_USER_HOME}" "${TMPDIR}"

# build-profile.json5 含本机签名，默认 gitignore；CI 用无签名模板
if [[ ! -f harmony/build-profile.json5 ]]; then
  echo "写入 harmony/build-profile.json5（无签名，供 CI/冒烟）"
  cat > harmony/build-profile.json5 <<'EOF'
{
  app: {
    products: [
      {
        name: 'default',
        compatibleSdkVersion: '5.0.0(12)',
        targetSdkVersion: '26.0.0',
        runtimeOS: 'HarmonyOS',
        buildOption: {
          nativeCompiler: 'BiSheng'
        }
      },
    ],
    buildModeSet: [
      { name: 'debug' },
      { name: 'release' },
    ],
    signingConfigs: [],
  },
  modules: [
    {
      name: 'entry',
      srcPath: './entry',
      targets: [
        {
          name: 'default',
          applyToProducts: ['default'],
        },
      ],
    },
  ],
}
EOF
fi

bash scripts/prepare-harmony-hvigor-plugin.sh

echo "打包 JS bundle（${BUILD_MODE}）..."
if [[ "${BUILD_MODE}" == "release" ]]; then
  pnpm exec react-native bundle-harmony --dev false
else
  pnpm exec react-native bundle-harmony --dev true
fi

(
  cd harmony
  echo "ohpm install..."
  "${OHPM}" install
)

(
  cd harmony
  echo "hvigor assembleHap (buildMode=${BUILD_MODE})..."
  "${HVIGOR}" --mode module \
    -p module=entry@default \
    -p product=default \
    -p buildMode="${BUILD_MODE}" \
    assembleHap \
    --no-daemon
)

HAP="$(find harmony/entry/build -name '*.hap' | head -n 1)"
[[ -f "${HAP}" ]] || { echo "未找到 HAP" >&2; exit 1; }
echo "HAP=${HAP}"
ls -lh "${HAP}"
