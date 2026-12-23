import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const e2eRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: e2eRoot,
  test: {
    include: ["smoke/**/*.test.ts"],
    environment: "node",
    testTimeout: 180_000,
    hookTimeout: 180_000,
    fileParallelism: false,
    sequence: { concurrent: false },
  },
});
