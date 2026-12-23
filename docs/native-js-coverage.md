# Native JS Bundle 覆盖率

本仓库通过本地 npm 包 [`@canyonjs/native-coverage`](../packages/native-coverage/package.json) 采集 Android 和 iOS 的业务 JS/TS 覆盖率。支持 **Android 模拟器或已连接的设备**与 **iOS Simulator**；不支持 iOS 真机和 Harmony。不需要 Midscene、Vitest、Metro 开发服务器或网络收集服务。

## 在 GitHub Actions 验证

在 Actions 中打开 **Android 冒烟** 或 **iOS 冒烟**，选择 **Run workflow**，选择包含本次修改的分支，勾选 `native_coverage`。流水线会打包并安装覆盖率测试包，在现有冒烟用例关闭 App 前执行 `flush`，随后归档基线、原始快照和 `coverage-final.json`。产物名分别是 `android-native-js-coverage` 和 `ios-native-js-coverage`。普通 push / PR 冒烟默认不采集。

## 独立 CLI 用法

先在仓库根目录执行 `pnpm install --frozen-lockfile`。Android 需要 Android SDK、Java 和 `adb`；iOS 需要 Xcode、CocoaPods 及已安装的模拟器运行时。

### 1. 构建并安装测试包

```sh
# Android：按需设置 Android SDK 路径和目标 ABI。
pnpm coverage:build:android

# iOS Simulator：安装 CocoaPods 依赖后构建。
pod install --project-directory=ios
pnpm coverage:build:ios
```

构建命令会打印 `manifest.json` 的路径。同目录下有 Android 的 `app-coverage.apk` 或 iOS 的 `app.app`，以及与实际内置 Hermes bundle 同批的 `baseline.json`。两个测试包的应用 ID 都是 `com.yourorgname.app.coverage`，不会覆盖普通包。

```sh
# 任选一个平台；BUILD_DIR 指向刚才的 manifest.json 所在目录。
adb -s "$ANDROID_SERIAL" install -r "$BUILD_DIR/app-coverage.apk"
xcrun simctl install "$SIM_UDID" "$BUILD_DIR/app.app"
```

打开测试包，手动执行要覆盖的操作。先不要关闭 App，也不要停留在后台。

### 2. 采集并出报告

```sh
# Android 用 adb serial；iOS 用 Simulator UDID。平台、应用 ID 从清单读取。
pnpm coverage:native flush \
  --manifest "$BUILD_DIR/manifest.json" \
  --device "$DEVICE_ID" \
  --output build/native-coverage/raw

pnpm coverage:native report \
  --manifest "$BUILD_DIR/manifest.json" \
  --input build/native-coverage/raw \
  --output build/native-coverage/report
```

- `flush` 向正在运行的 JS runtime 请求快照，等宿主落盘后才成功返回。退出 App 前调用；同一 App 实例不要并发执行多个 `flush`。
- `pull` 参数和 `flush` 相同，只尝试拉回已经写盘的 checkpoint。它不会唤起 App，也不能补回强杀前还没写盘的计数。报告包含仅取到 checkpoint 的 runtime 时会提示不完整。
- `report` 产出标准 Istanbul `coverage-final.json`。同一 runtime 多份累计快照只取序号最大的一份，不会重复计数。打包但没求值的模块通过基线补零；不同构建、不同平台分别报告。
- 接 Midscene 或其他测试框架时，把 `flush` 放在停止 App **之前**。现有 smoke 不自动启用覆盖率；也没有自动上传 Canyon。

## 实现位置

| 位置                                                                                                                                                  | 职责                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`index.js`](../index.js) 与包的 [`register.js`](../packages/native-coverage/src/register.js)                                                         | App 入口只 import 一行。默认运行时不启动采集；覆盖率构建注入专用标识后，才调用 Native TurboModule，并在 App 运行时轮询沙箱请求、序列化 `globalThis.__coverage__`。                                                                        |
| 包的 [`android/`](../packages/native-coverage/android/) 和 [`ios/`](../packages/native-coverage/ios/)                                                 | 通过 React Native autolinking/Codegen 链接；只处理沙箱内的固定请求、READY 和覆盖率快照文件。用临时文件和原子替换传输，不开端口、不加 deep link，不在原生线程直接读 Hermes 堆。Android 只在可调试包里工作，iOS 原生端只在 Simulator 工作。 |
| [`babel.config.ts`](../babel.config.ts)、[`metro.config.ts`](../metro.config.ts)、[`build-native-coverage.mjs`](../scripts/build-native-coverage.mjs) | 覆盖率构建启用 Istanbul/Canyon，标识区分 Metro 缓存，记录同一次 Metro 构建的业务模块。脚本用同批 Canyon 初始化数据生成基线，归档实际安装包，并校验 Hermes bundle 中的构建标识。普通构建不插桩、不启动采集器。                             |
| [`collector.mjs`](../packages/native-coverage/src/collector.mjs)                                                                                      | Android 通过 `adb run-as`、iOS 通过 `simctl get_app_container` 向已运行 App 的沙箱写请求并取回结果。请求绑定构建 ID、runtime ID 和唯一请求 ID；旧 App 或不匹配的快照不会被当作成功结果。CLI 和其他 Node 工具可以共用该模块。              |

Android 的 `coverage` 变体继承 Release 打包流程并内置 Hermes 字节码，OS 层开启 `debuggable` 是为了让宿主使用 `run-as`，不等同于生产包。iOS 使用独立 bundle ID 和 DerivedData 构建 Simulator Release。首次安装本地 npm 包后必须重打原生包，单独刷新 JS 不会安装 TurboModule。

统计范围是当前平台实际打进 bundle、纳入 Istanbul 插桩的 `src/` 代码。只收集主 React Native JS runtime，不覆盖 Native、Web、第三方依赖或 Worklets/UI 等其他 runtime。

```sh
pnpm coverage:test
```
