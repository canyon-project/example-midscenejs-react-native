import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const app = "com.yourorgname.app.coverage";
const platform = process.argv[2];
const canyonDir = join(root, ".canyon_output");
const home = join(root, "build", "native-coverage");
const buildId = `nc-${Date.now()}-${randomBytes(6).toString("hex")}`;
const output = join(home, platform ?? "", buildId);
const bundleName = platform === "android" ? "assets/index.android.bundle" : "main.jsbundle";
const modulesFile = join(output, "modules.ndjson");
const env = {
  ...process.env,
  NATIVE_COVERAGE: "1",
  NATIVE_COVERAGE_BUILD_ID: buildId,
  NATIVE_COVERAGE_PLATFORM: platform,
  NATIVE_COVERAGE_MODULES_FILE: modulesFile,
};

function build() {
  if (!["android", "ios"].includes(platform)) throw new Error("构建平台必须为 android 或 ios");
  let packagePath;
  let bundle;
  const oldFiles = new Set(existsSync(canyonDir) ? readdirSync(canyonDir) : []);
  mkdirSync(output, { recursive: true });
  if (platform === "android") {
    const android = join(root, "android");
    const architectures = process.env.REACT_NATIVE_ARCHITECTURES;
    execFileSync(
      "./gradlew",
      [
        "assembleCoverage",
        "--rerun-tasks",
        "--no-build-cache",
        ...(architectures ? [`-PreactNativeArchitectures=${architectures}`] : []),
      ],
      { cwd: android, env, stdio: "inherit" },
    );
    const apk = join(android, "app/build/outputs/apk/coverage/app-coverage.apk");
    packagePath = "app-coverage.apk";
    bundle = execFileSync("unzip", ["-p", apk, bundleName], { maxBuffer: 64 * 1024 * 1024 });
    copyFileSync(apk, join(output, packagePath));
    const map = join(
      android,
      "app/build/generated/sourcemaps/react/coverage/index.android.bundle.map",
    );
    if (existsSync(map)) copyFileSync(map, join(output, "bundle.map"));
  } else {
    const ios = join(root, "ios");
    if (!existsSync(join(ios, "Pods/Manifest.lock")))
      throw new Error("请先执行 pod install --project-directory=ios");
    const derived = join(home, "ios", "DerivedData");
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
        `APP_BUNDLE_IDENTIFIER=${app}`,
        `SOURCEMAP_FILE=${join(output, "bundle.map")}`,
        ...[
          "NATIVE_COVERAGE",
          "NATIVE_COVERAGE_BUILD_ID",
          "NATIVE_COVERAGE_PLATFORM",
          "NATIVE_COVERAGE_MODULES_FILE",
        ].map((key) => `${key}=${env[key]}`),
        "CODE_SIGNING_ALLOWED=NO",
        "build",
      ],
      { cwd: ios, env, stdio: "inherit" },
    );
    packagePath = "app.app";
    const built = join(derived, "Build/Products/Release-iphonesimulator/app.app");
    bundle = readFileSync(join(built, bundleName));
    cpSync(built, join(output, packagePath), { recursive: true });
  }
  if (!bundle.subarray(0, 8).equals(Buffer.from("c61fbc03c103191f", "hex"))) {
    throw new Error("构建产物未包含预期的 Hermes 字节码");
  }
  // Hermes 保留注册模块使用的构建标识；不要将上一次增量构建的 bundle 当成本次产物。
  if (!bundle.includes(buildId)) throw new Error("包内 Hermes bundle 缺少本次覆盖率构建标识");

  const modules = new Set(
    readFileSync(modulesFile, "utf8")
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => realpathSync(JSON.parse(line))),
  );
  const baseline = new Map();
  for (const name of readdirSync(canyonDir)) {
    if (!name.startsWith("coverage-final-init-") || !name.endsWith(".json") || oldFiles.has(name))
      continue;
    const entries = JSON.parse(readFileSync(join(canyonDir, name), "utf8"));
    for (const [path, entry] of Object.entries(entries)) {
      if (!modules.has(realpathSync(path))) continue;
      const previous = baseline.get(path);
      if (previous && JSON.stringify(previous) !== JSON.stringify(entry))
        throw new Error(`发现不一致的基线：${path}`);
      baseline.set(path, entry);
    }
  }
  if (!baseline.size) throw new Error("同一 bundle 的 Istanbul 基线为空");
  writeFileSync(join(output, "baseline.json"), JSON.stringify(Object.fromEntries(baseline)));
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const manifest = join(output, "manifest.json");
  writeFileSync(
    manifest,
    JSON.stringify(
      {
        schemaVersion: 1,
        buildId,
        platform,
        app,
        sha,
        packagePath,
        bundlePath: bundleName,
        bundleSha256: createHash("sha256").update(bundle).digest("hex"),
      },
      null,
      2,
    ),
  );
  writeFileSync(join(dirname(output), "latest-manifest.txt"), `${manifest}\n`);
  console.log(`覆盖率构建清单：${manifest}`);
}

const lock = join(home, "build.lock");
let fd;
try {
  mkdirSync(dirname(lock), { recursive: true });
  fd = openSync(lock, "wx");
  build();
} catch (error) {
  console.error(
    `覆盖率构建失败：${error.code === "EEXIST" && fd === undefined ? `已有覆盖率构建占用 ${lock}` : error.message}`,
  );
  process.exitCode = 1;
} finally {
  if (fd !== undefined) {
    closeSync(fd);
    unlinkSync(lock);
  }
}
