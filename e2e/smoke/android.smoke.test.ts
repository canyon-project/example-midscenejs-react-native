/**
 * Android 冒烟：启动 App → 必须看到媒体列表和底部标签。
 */
import { execFileSync } from "node:child_process";

import { AndroidDevice, getConnectedDevices } from "@midscene/android";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";

import { startSmokeCoverage } from "../coverage/smoke.js";
import { ANDROID_APP_ID, ANDROID_LAUNCH_TARGET } from "./constants";
import {
  HOME_TITLE,
  textFromAccessibilityXml,
  textFromElements,
  waitForHomeScreen,
} from "./welcome-screen";

let device: AndroidDevice | undefined;
let udid = "";
let coverage: Awaited<ReturnType<typeof startSmokeCoverage>>;
let launched = false;

beforeAll(async () => {
  const devices = await getConnectedDevices();
  if (devices.length === 0) {
    throw new Error("没有已连接的 Android 设备/模拟器（adb devices 为空）");
  }
  udid = devices[0]!.udid;
  coverage = await startSmokeCoverage("android", udid);
});

afterAll(async () => {
  await coverage?.close();
});

beforeEach(async () => {
  launched = false;
  device = new AndroidDevice(udid);
  await device.connect();
});

afterEach(async () => {
  const current = device;
  device = undefined;
  if (!current) return;
  try {
    if (launched) await coverage?.snapshot("before-teardown");
  } finally {
    try {
      await current.terminate(ANDROID_APP_ID);
    } catch {
      // App 可能已退出，仍要释放设备资源。
    }
    await current.destroy();
  }
});

function adbShell(command: string): string {
  return execFileSync("adb", ["-s", udid, "shell", command], {
    encoding: "utf8",
  });
}

function dumpUiAutomatorXml(): string {
  try {
    adbShell("uiautomator dump /sdcard/window_dump.xml");
    return adbShell("cat /sdcard/window_dump.xml");
  } catch (error) {
    return `uiautomator dump failed: ${error instanceof Error ? error.message : String(error)}`;
  }
}

test("Android 打开后进入媒体列表", async () => {
  if (!device) throw new Error("Device 未初始化");

  adbShell(`am force-stop ${ANDROID_APP_ID}`);
  await device.launch(ANDROID_LAUNCH_TARGET);
  launched = true;

  const blob = await waitForHomeScreen(async () => {
    const fromDump = textFromAccessibilityXml(dumpUiAutomatorXml());
    if (fromDump.includes(HOME_TITLE)) {
      return fromDump;
    }
    try {
      const elements = await device!.getElementsInfo();
      return `${fromDump}\n${textFromElements(elements)}`;
    } catch {
      return fromDump;
    }
  });

  expect(blob).toContain(HOME_TITLE);
  await coverage.snapshot("home");

  const pid = adbShell(`pidof -s ${ANDROID_APP_ID}`).trim();
  expect(pid, "App 进程应存在").toMatch(/^\d+$/);

  const focus = adbShell(
    "dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' | head -n 5",
  );
  expect(focus).toContain(ANDROID_APP_ID);
});
