import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { collectorPort, collectorUrls } from "../../coverage-client/config.js";
import { startCollector } from "./collector.js";

const outputDir = fileURLToPath(new URL("../../.canyon_output/", import.meta.url));

export async function startSmokeCoverage(platform, udid) {
  const endpoint = new URL(collectorUrls[platform]);
  const devicePort = `tcp:${endpoint.port || 80}`;
  const reverse = platform === "android" && endpoint.protocol === "http:";
  const adbReverse = (...args) => execFileSync("adb", ["-s", udid, "reverse", ...args]);
  const collector = await startCollector({ port: collectorPort, outputDir });
  try {
    if (reverse) adbReverse("--no-rebind", devicePort, `tcp:${collectorPort}`);
  } catch (error) {
    await collector.close();
    throw error;
  }

  return {
    async snapshot(label) {
      const filename = await collector.snapshot({ label: `${platform}-${label}` });
      console.log(`覆盖率已保存：${filename}`);
    },
    async close() {
      try {
        if (reverse) adbReverse("--remove", devicePort);
      } finally {
        await collector.close();
      }
    },
  };
}
