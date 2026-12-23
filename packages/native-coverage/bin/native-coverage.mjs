#!/usr/bin/env node
import { parseArgs } from "node:util";

import { collect, readManifest, report } from "../src/collector.mjs";

try {
  const [command, ...args] = process.argv.slice(2);
  const { values } = parseArgs({
    args,
    options: {
      platform: { type: "string" },
      device: { type: "string" },
      app: { type: "string" },
      manifest: { type: "string" },
      input: { type: "string" },
      output: { type: "string" },
      timeout: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (!command || command === "--help" || values.help) {
    console.log(`用法：
  native-coverage flush|pull --manifest <文件> --device <序列号或 UDID> --output <目录> [--timeout <毫秒>]
  native-coverage report --manifest <文件> --input <快照目录> --output <目录>`);
  } else if (command === "report") {
    if (!values.manifest || !values.input || !values.output)
      throw new Error("report 需要 --manifest、--input 和 --output");
    const result = await report({
      manifestPath: values.manifest,
      input: values.input,
      output: values.output,
    });
    console.log(result.path);
    if (result.incomplete.length)
      console.warn(`报告包含未完成的运行时（只取到 checkpoint）：${result.incomplete.join(", ")}`);
  } else if (command === "flush" || command === "pull") {
    if (!values.manifest || !values.device || !values.output)
      throw new Error(`${command} 需要 --manifest、--device 和 --output`);
    const manifest = await readManifest(values.manifest);
    const timeout = values.timeout === undefined ? undefined : Number(values.timeout);
    if (timeout !== undefined && (!Number.isSafeInteger(timeout) || timeout <= 0))
      throw new Error("--timeout 必须是正整数（毫秒）");
    const result = await collect({
      manifest,
      platform: values.platform ?? manifest.platform,
      app: values.app,
      device: values.device,
      output: values.output,
      timeout,
      kind: command === "flush" ? "flush" : "checkpoint",
    });
    console.log(result.path);
    if (command === "pull") console.warn("已取回 checkpoint，覆盖率可能不完整");
  } else {
    throw new Error(`未知命令：${command}，请使用 --help 查看用法`);
  }
} catch (error) {
  console.error(`采集覆盖率失败：${error.message}`);
  process.exitCode = 1;
}
