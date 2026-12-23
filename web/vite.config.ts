import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vite";
import { rnw } from "vite-plugin-rnw";

const webDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(webDir, "..");

export default defineConfig(({ mode }) => {
  return {
    root: webDir,
    define: {
      "process.env.NODE_ENV": JSON.stringify(mode === "production" ? "production" : "development"),
      global: "globalThis",
    },
    resolve: {
      alias: [
        {
          find: "@",
          replacement: path.resolve(rootDir, "src"),
        },
      ],
      dedupe: ["react", "react-dom", "react-native-web"],
    },
    optimizeDeps: {
      include: ["react-native-web"],
    },
    server: {
      port: 5173,
      fs: {
        allow: [rootDir],
      },
    },
    plugins: [rnw()],
    build: {
      outDir: "dist",
      emptyOutDir: true,
    },
  };
});
