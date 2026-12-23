#!/usr/bin/env bash
# 确保有一台 iOS 模拟器在线（CI 里可预先 export SIM_UDID）
set -euo pipefail

# 按优先级把可用 iPhone 的 UDID 打到 stdout，一行一个。
# 已开机的普通 iPhone 优先，避免去拉一台更新但起不来的机型（例如 iPhone Duo）。
pick_simulators() {
  python3 - <<'PY'
import json, subprocess, sys

data = json.loads(
    subprocess.check_output(["xcrun", "simctl", "list", "devices", "available", "-j"], text=True)
)

prefixes = (
    "iPhone 17 Pro",
    "iPhone 17",
    "iPhone 16",
    "iPhone 15",
    "iPhone 14",
    "iPhone SE",
    "iPhone Air",
    "iPhone",
)

candidates = []
for runtime, devices in data.get("devices", {}).items():
    if "iOS" not in runtime and "iphonesos" not in runtime.lower():
        continue
    for device in devices:
        name = device.get("name", "")
        if device.get("isAvailable") and "iPhone" in name:
            candidates.append((runtime, device))

if not candidates:
    sys.stderr.write("未找到可用的 iPhone 模拟器\n")
    sys.exit(1)

runtimes = sorted({runtime for runtime, _ in candidates}, reverse=True)
runtime_rank = {runtime: index for index, runtime in enumerate(runtimes)}

def sort_key(item):
    runtime, device = item
    name = device["name"]
    prefix_rank = next((index for index, prefix in enumerate(prefixes) if name.startswith(prefix)), 50)
    weird = 1 if ("Duo" in name or "Pair" in name) else 0
    booted = 0 if device.get("state") == "Booted" else 1
    return (weird, booted, prefix_rank, runtime_rank[runtime])

for runtime, device in sorted(candidates, key=sort_key):
    print(device["udid"])
    print(f"{device['name']} {device.get('state', '')} {runtime}", file=sys.stderr)
PY
}

is_booted() {
  local udid="$1"
  xcrun simctl list devices | grep "$udid" | grep -q "(Booted)"
}

publish_udid() {
  local udid="$1"
  export SIM_UDID="$udid"
  if [[ -n "${GITHUB_ENV:-}" ]]; then
    echo "SIM_UDID=$udid" >> "$GITHUB_ENV"
  fi
  # 父进程用 bash 调用本脚本时读不到 export，靠这一行取回
  echo "SIM_UDID=$udid"
}

CANDIDATES=()
if [[ -n "${SIM_UDID:-}" ]]; then
  CANDIDATES+=("$SIM_UDID")
else
  while IFS= read -r line; do
    [[ -n "$line" ]] && CANDIDATES+=("$line")
  done < <(pick_simulators)
fi

if [[ ${#CANDIDATES[@]} -eq 0 ]]; then
  echo "未找到可用的 iPhone 模拟器" >&2
  exit 1
fi

for UDID in "${CANDIDATES[@]}"; do
  if is_booted "$UDID"; then
    echo "已有 iOS 模拟器在线: $UDID"
    xcrun simctl list devices | grep "$UDID" || true
    publish_udid "$UDID"
    exit 0
  fi

  if [[ "${SKIP_EMULATOR_START:-}" == "1" ]]; then
    echo "SKIP_EMULATOR_START=1 但模拟器未 Boot: $UDID" >&2
    continue
  fi

  echo "启动 iOS 模拟器: $UDID"
  if ! xcrun simctl boot "$UDID" 2>/dev/null; then
    if ! is_booted "$UDID"; then
      echo "boot 失败，换下一台: $UDID" >&2
      continue
    fi
  fi
  if ! xcrun simctl bootstatus "$UDID" -b; then
    echo "bootstatus 失败，换下一台: $UDID" >&2
    xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true
    continue
  fi
  if is_booted "$UDID"; then
    publish_udid "$UDID"
    echo "iOS 模拟器已开机: $UDID"
    exit 0
  fi
  echo "模拟器没有进入 Booted，换下一台: $UDID" >&2
done

echo "没有能开机的 iPhone 模拟器" >&2
exit 1
