import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const cli = fileURLToPath(
  new URL("../../packages/native-coverage/bin/native-coverage.mjs", import.meta.url),
);

export async function flushNativeCoverage(
  platform: "android" | "ios",
  device: string,
  app: string,
) {
  const manifest = process.env.NATIVE_COVERAGE_MANIFEST;
  if (!manifest) return;
  try {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [
        cli,
        "flush",
        "--platform",
        platform,
        "--device",
        device,
        "--app",
        app,
        "--manifest",
        manifest,
        "--output",
        "build/native-coverage/raw",
      ],
      { timeout: 20000 },
    );
    console.log(stdout.trim());
  } catch (error) {
    throw new Error(
      `收集 ${platform} 覆盖率失败：${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}
