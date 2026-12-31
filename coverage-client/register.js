import { Platform } from "react-native";

import { startCoverageClient } from "./client.js";
import { collectorUrls } from "./config.js";

let started = false;

export function startAppCoverage() {
  const url = collectorUrls[Platform.OS];
  if (started || !url || !globalThis.__coverage__) return;
  startCoverageClient({ url });
  started = true;
}
