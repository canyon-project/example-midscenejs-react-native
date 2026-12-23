# Native JS 覆盖率快照

本地包 `@canyonjs/native-coverage` 支持 Android 和 iOS Simulator。`index.js` 里的 import 只把设备当前的 `globalThis.__coverage__` 暴露给 runner；App 不主动上传，也不在设备上写文件。构建测试包时只启用 Istanbul 插桩，保留语句、函数和分支的源码位置与命中计数。

## 工作原理

1. **构建时插桩，运行时计数。** 覆盖率构建设置 `NATIVE_COVERAGE=1`，由 [`babel.config.ts`](../babel.config.ts) 给业务 JS/TS 加 Istanbul 计数器。插桩后的代码和业务代码一起打进 Release bundle。设备执行这些代码时，计数器更新当前 JS runtime 内存里的 `globalThis.__coverage__`。每个文件的数据包含语句、函数、分支的位置映射（`statementMap`、`fnMap`、`branchMap`）和命中计数（`s`、`f`、`b`）。npm 包本身不生成这些计数。
2. **App 只暴露当前内存。** 入口中的 `import "@canyonjs/native-coverage/register"` 加载 [`register.js`](../packages/native-coverage/src/register.js)，尝试启动随 npm 包自动链接的 TurboModule。原生构建开关默认关闭；普通 Release 不监听，JS 也不会启动轮询。启用时，runner 的一次连接就是一次取数请求：原生模块将请求交给 JS，[`runtime.js`](../packages/native-coverage/src/runtime.js) 在同一个 JS runtime 中序列化当时的 `__coverage__`，再交还原生模块回传。原生层不直接读取 Hermes 内存，也不写覆盖率文件。
3. **runner 主动取数并写盘。** [`collector.mjs`](../packages/native-coverage/src/collector.mjs) 把平台差异封装在 `requestCoverage()` 里：Android 用 `adb forward` 临时把宿主端口转发到设备的本地 socket，取完就撤掉转发；iOS Simulator 用宿主与模拟器共享的 `127.0.0.1:18687`。runner 收完整个响应并检查 Istanbul 数据结构，随后由 `saveCoverage()` 将原始对象单独写成一份 JSON。两端都不需要另起覆盖率服务。

**换测试框架时只需要换调用时机。** 当前由 Midscene 冒烟用例在 `afterEach` 调用宿主采集器；Appium、Detox 或自研框架也可以在关 App 前调用相同的 Node API 或 CLI。采集器不依赖测试框架，不会替框架判断何时该取数；也不会反向驱动 App 或收集其他 JS runtime 的数据。

## 什么时候取、取到哪

- Android / iOS 冒烟用例在 `afterEach` 中、关闭 App 之前取一次。即使断言失败，也会尝试取数。用例中如果要提前关 App 或重启 JS runtime，先显式调用 [`captureNativeCoverage`](../e2e/smoke/native-coverage.ts)；长用例也可以在关键步骤后主动保存一份。App 崩溃或被强杀后，无法再读取已丢失的 JS 内存。
- 只有设置 `NATIVE_COVERAGE_OUTPUT` 时才自动采集。每次采集在 runner 指定目录写一份独立的原始 Istanbul JSON，文件名包含时间、采集点和随机后缀。JSON 内是当时的累计计数，不清零、不合并、不补零，也不生成报告。采集失败会让 hook 报错，不会悄悄写空文件。
- 只收集当前主 RN JS runtime 已执行并纳入插桩的 `src/` 代码。不统计没有执行的模块、其他 Worklet runtime、第三方依赖、原生或 Web。

## GitHub Actions

PR 会自动运行 Android 和 iOS 覆盖率冒烟。在 PR 的 **Checks** 打开对应检查的运行摘要，即可看到该平台的语句、分支、函数和行覆盖率；未加载的模块不在统计分母中，两个平台分别统计。如果冒烟失败但已有快照，摘要会标明结果可能不完整。普通 push 不采集；手动运行 **Android 冒烟** 或 **iOS 冒烟** 时可勾选 `native_coverage`。

流水线仍在 runner 的 `.canyon_output/` 逐份保存原始 JSON，并分别归档到 `android-native-js-coverage` 和 `ios-native-js-coverage`。概览由 NYC 读取本次运行的快照计算，不改写或替换原始 JSON。拿到快照后也可运行 `pnpm gen-coverage-report`，在终端查看概览，并打开 `coverage/index.html` 查看文件明细。

## 独立取数

换测试框架时也可以直接调用 CLI。先用 `pnpm coverage:build:android` 或 `pnpm coverage:build:ios` 构建，在目标设备安装并运行对应安装包。脚本使用原有 Release 配置和应用 ID，把覆盖率产物放在独立的构建目录。只有覆盖率构建脚本启用 Istanbul 和原生监听；普通 Release 即使链接了 npm 包也不会监听。两个包应用 ID 相同，不能并存安装。Android 用 ADB 序列号；iOS 用 Simulator UDID，只启动一个目标模拟器。iOS 真机及 Harmony 不支持。

```sh
pnpm coverage:native \
  --platform "$PLATFORM" --device "$DEVICE_ID" \
  --app com.yourorgname.app --label 媒体列表
```

CLI 默认写到当前目录下的 `.canyon_output/`，可用 `--output` 改目录。要在同一个 App 进程中取多个时刻的数据，直接重复调用即可；每次都保留，不会覆盖之前的快照。
