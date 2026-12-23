import { AppState, Platform } from "react-native";

import { createRuntime } from "./runtime";

const buildId = "__CANYON_NATIVE_COVERAGE_DISABLED__";

async function install() {
  const { default: native } = await import("./specs/NativeCanyonNativeCoverage");
  if (!native) throw new Error("未链接 CanyonNativeCoverage，请重新构建原生测试包");

  const runtime = createRuntime({
    native,
    buildId,
    runtimeId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
    getCoverage: () => globalThis.__coverage__,
  });

  if (!(await runtime.register())) throw new Error("Native 覆盖率存储不可用");
  let warned = false;
  const poll = () =>
    runtime.poll().catch((error) => {
      if (!warned) console.warn("Native 覆盖率快照失败", error);
      warned = true;
    });
  AppState.addEventListener("change", (state) => {
    if (state === "background" || state === "inactive") {
      runtime.checkpoint();
      void poll();
    }
  });
  setInterval(poll, 400);
  void poll();
}

if (buildId.startsWith("nc-") && (Platform.OS === "android" || Platform.OS === "ios")) {
  void install().catch((error) => console.warn("Native 覆盖率启动失败", error));
}
