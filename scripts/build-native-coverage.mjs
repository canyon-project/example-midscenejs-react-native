import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const env = { ...process.env, NATIVE_COVERAGE: "1" };

try {
  switch (process.argv[2]) {
    case "android": {
      const architectures = process.env.REACT_NATIVE_ARCHITECTURES;
      const output = join(root, "build/native-coverage/android");
      execFileSync(
        "./gradlew",
        [
          "assembleRelease",
          "--init-script",
          join(root, "scripts/native-coverage-android.init.gradle"),
          "-PcanyonNativeCoverage=1",
          `-PcanyonNativeCoverageOutput=${output}`,
          "--no-build-cache",
          ...(architectures ? [`-PreactNativeArchitectures=${architectures}`] : []),
        ],
        { cwd: join(root, "android"), env, stdio: "inherit" },
      );
      console.log(`覆盖率安装包：${join(output, "outputs/apk/release/app-release.apk")}`);
      break;
    }
    case "ios": {
      const ios = join(root, "ios");
      if (!existsSync(join(ios, "Pods/Manifest.lock"))) {
        throw new Error("请先执行 pod install --project-directory=ios");
      }
      const derived = join(root, "build/native-coverage/ios/DerivedData");
      execFileSync(
        "xcodebuild",
        [
          "-workspace",
          "app.xcworkspace",
          "-scheme",
          "app",
          "-configuration",
          "Release",
          "-sdk",
          "iphonesimulator",
          "-destination",
          "generic/platform=iOS Simulator",
          "-derivedDataPath",
          derived,
          "CANYON_NATIVE_COVERAGE_ENABLED=1",
          "NATIVE_COVERAGE=1",
          "CODE_SIGNING_ALLOWED=NO",
          "build",
        ],
        { cwd: ios, env, stdio: "inherit" },
      );
      console.log(
        `覆盖率安装包：${join(derived, "Build/Products/Release-iphonesimulator/app.app")}`,
      );
      break;
    }
    default:
      throw new Error("构建平台必须为 android 或 ios");
  }
} catch (error) {
  console.error(`覆盖率构建失败：${error.message}`);
  process.exitCode = 1;
}
