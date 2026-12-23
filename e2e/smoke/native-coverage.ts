import { requestCoverage, saveCoverage } from "@canyonjs/native-coverage/collector";

export async function captureNativeCoverage(
  platform: "android" | "ios",
  device: string,
  app: string,
  label: string,
) {
  const output = process.env.NATIVE_COVERAGE_OUTPUT;
  if (!output) return;
  const coverage = await requestCoverage({ platform, device, app });
  const path = await saveCoverage(output, coverage, `${platform}-${label}`);
  console.log(`已在 runner 保存 ${label} 的原始覆盖率：${path}`);
}
