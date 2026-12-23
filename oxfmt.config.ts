import { defineConfig } from "oxfmt";

export default defineConfig({
  sortImports: true,
  // DevEco/ohpm 会按 JSON5（无引号键、尾逗号）写回；oxfmt 会改成带引号 JSON，来回打架。
  ignorePatterns: ["**/oh-package.json5", "**/oh-package-lock.json5"],
});
