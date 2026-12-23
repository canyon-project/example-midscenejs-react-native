/**
 * 鸿蒙冒烟：启动 App → Ability 在前台且进程存活。
 *
 * RNOH Fabric 下 uitest dumpLayout 经常只有系统状态栏 / Ability 壳，
 * 抽不到 RN Text；因此用 aa dump + pid 做 Release 包装机冒烟。
 */
import { execFileSync } from "node:child_process";

import { HarmonyDevice, getConnectedDevices } from "@midscene/harmony";
import { afterEach, beforeEach, expect, test } from "vitest";

import { APP_ID } from "./constants";

let device: HarmonyDevice | undefined;
const hdcBin = process.env.HDC || "hdc";

beforeEach(async () => {
  const devices = await getConnectedDevices();
  if (devices.length === 0) {
    throw new Error("没有已连接的鸿蒙设备/模拟器（hdc list targets 为空）");
  }
  const first = devices[0] as { deviceId?: string; udid?: string };
  const id = first.deviceId ?? first.udid;
  if (!id) throw new Error("无法解析鸿蒙设备 ID");
  device = new HarmonyDevice(id);
  await device.connect();
});

afterEach(async () => {
  const current = device;
  device = undefined;
  if (!current) return;
  try {
    await current.terminate(APP_ID);
  } catch {
    // ignore
  }
  await current.destroy();
});

function hdcShell(args: string[]): string {
  return execFileSync(hdcBin, ["shell", ...args], {
    encoding: "utf8",
    timeout: 20_000,
  });
}

async function waitForAbility(timeoutMs = 45_000): Promise<string> {
  const started = Date.now();
  let last = "";
  while (Date.now() - started < timeoutMs) {
    try {
      last = hdcShell(["aa", "dump", "-a"]);
      if (last.includes(APP_ID) && /EntryAbility/i.test(last)) {
        return last;
      }
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await new Promise((r) => setTimeout(r, 1_500));
  }
  throw new Error(
    `鸿蒙未看到 ${APP_ID} EntryAbility\n--- aa dump 预览 ---\n${last.slice(0, 1200)}`,
  );
}

test("鸿蒙打开后 Ability 存活", async () => {
  if (!device) throw new Error("Device 未初始化");

  try {
    hdcShell(["aa", "force-stop", APP_ID]);
  } catch {
    // ignore
  }

  await device.launch(APP_ID);
  try {
    hdcShell(["aa", "start", "-a", "EntryAbility", "-b", APP_ID]);
  } catch {
    // launch 已成功时 start 可能报 already
  }

  const dump = await waitForAbility();
  expect(dump).toContain(APP_ID);
  expect(dump).toMatch(/EntryAbility/);

  const pid = hdcShell(["pidof", APP_ID]).trim();
  expect(pid, "App 进程应存在").toMatch(/^\d+$/);
});
