import { defineConfig } from "oxlint";

export default defineConfig({
  $schema: "./node_modules/oxlint/configuration_schema.json",
  plugins: ["import", "typescript", "unicorn", "oxc"],
  // RN CLI 用 require 加载，必须保持 CommonJS
  ignorePatterns: ["**/react-native.config.js", "web/dist/**"],
  env: {
    builtin: true,
  },
  categories: {
    correctness: "error",
  },
  rules: {
    "no-var": "error",
    "prefer-const": "error",
    // `== null` / `!= null` 同时覆盖 null 与 undefined，保留这种惯用法
    eqeqeq: ["error", "always", { null: "ignore" }],
    "object-shorthand": "error",
    "prefer-template": "error",
    "prefer-rest-params": "error",
    "prefer-spread": "error",
    "prefer-arrow-callback": ["error", { allowNamedFunctions: true }],
    "no-array-constructor": "error",
    "no-eval": "error",
    "no-implied-eval": "error",
    "no-with": "error",
    "import/no-commonjs": "error",
    "typescript/no-var-requires": "error",
    "unicorn/prefer-module": "error",
  },
});
