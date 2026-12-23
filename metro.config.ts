import { appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createHarmonyMetroConfig } from "@react-native-oh/react-native-harmony/metro.config.js";
import { getDefaultConfig, mergeConfig } from "@react-native/metro-config";
import type { MetroConfig } from "@react-native/metro-config";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/** 与 tsconfig paths 对齐。Metro 不读 paths，`@/` 要在这里改写。 */
function rewriteAlias(moduleName: string): string {
  if (moduleName === "@/assets" || moduleName.startsWith("@/assets/")) {
    const rest = moduleName.slice("@/assets".length).replace(/^\//, "");
    return path.join(projectRoot, "assets", rest);
  }
  if (moduleName.startsWith("@/")) {
    return path.join(projectRoot, "src", moduleName.slice(2));
  }
  return moduleName;
}

const config: MetroConfig = {
  transformer: {
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
  },
};

const merged = mergeConfig(
  getDefaultConfig(projectRoot),
  createHarmonyMetroConfig({
    reactNativeHarmonyPackageName: "@react-native-oh/react-native-harmony",
  }),
  config,
);

const previousResolve = merged.resolver?.resolveRequest;

const withAlias: MetroConfig = {
  resolver: {
    resolveRequest(context, moduleName, platform) {
      const resolvedName = rewriteAlias(moduleName);
      if (previousResolve) {
        return previousResolve(context, resolvedName, platform);
      }
      return context.resolveRequest(context, resolvedName, platform);
    },
  },
};

const modulesFile = process.env.NATIVE_COVERAGE_MODULES_FILE;
const previousFilter = merged.serializer.processModuleFilter;
const coverageConfig: MetroConfig =
  process.env.NATIVE_COVERAGE === "1" && modulesFile
    ? {
        cacheVersion: `native-coverage-${process.env.NATIVE_COVERAGE_BUILD_ID}`,
        serializer: {
          processModuleFilter(module) {
            const included = previousFilter(module);
            if (included && path.relative(projectRoot, module.path).startsWith(`src${path.sep}`)) {
              appendFileSync(modulesFile, `${JSON.stringify(module.path)}\n`);
            }
            return included;
          },
        },
      }
    : {};

export default mergeConfig(merged, withAlias, coverageConfig);
