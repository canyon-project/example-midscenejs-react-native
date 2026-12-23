import { fileURLToPath } from "node:url";

import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./smoke",
  testMatch: "web.smoke.spec.ts",
  outputDir: "./test-results",
  use: {
    baseURL,
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "pnpm exec vite preview --config web/vite.config.ts --host 127.0.0.1 --port 4173 --strictPort",
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    url: baseURL,
  },
});
