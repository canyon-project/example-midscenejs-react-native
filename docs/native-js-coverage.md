# Native JS 覆盖率快照

本地包 `@canyonjs/native-coverage` 支持 Android 和 iOS Simulator。`index.js` 里的 import 只把设备当前的 `globalThis.__coverage__` 暴露给 runner；App 不主动上传，也不在设备上写文件。构建测试包时只启用 Istanbul 插桩，保留语句、函数和分支的源码位置与命中计数。

## 什么时候取、取到哪

- Android / iOS 冒烟用例在 `afterEach` 中、关闭 App 之前取一次。即使断言失败，也会尝试取数。用例中如果要提前关 App 或重启 JS runtime，先显式调用 [`captureNativeCoverage`](../e2e/smoke/native-coverage.ts)；长用例也可以在关键步骤后主动保存一份。App 崩溃或被强杀后，无法再读取已丢失的 JS 内存。
- 只有设置 `NATIVE_COVERAGE_OUTPUT` 时才自动采集。每次采集在 runner 指定目录写一份独立的原始 Istanbul JSON，文件名包含时间、采集点和随机后缀。JSON 内是当时的累计计数，不清零、不合并、不补零，也不生成报告。采集失败会让 hook 报错，不会悄悄写空文件。
- 只收集当前主 RN JS runtime 已执行并纳入插桩的 `src/` 代码。不统计没有执行的模块、其他 Worklet runtime、第三方依赖、原生或 Web。

## GitHub Actions

手动运行 **Android 冒烟** 或 **iOS 冒烟**，勾选 `native_coverage`。流水线在 runner 的 `build/native-coverage/raw/` 写快照，Artifact 只包含这个目录下的 JSON，分别叫 `android-native-js-coverage` 和 `ios-native-js-coverage`。普通 push / PR 冒烟不采集。

## 独立取数

换测试框架时也可以直接调用 CLI。先用 `pnpm coverage:build:android` 或 `pnpm coverage:build:ios` 构建，在目标设备安装并运行对应安装包。脚本使用原有 Release 配置和应用 ID，把覆盖率产物放在独立的构建目录。只有覆盖率构建脚本启用 Istanbul 和原生监听；普通 Release 即使链接了 npm 包也不会监听。两个包应用 ID 相同，不能并存安装。Android 用 ADB 序列号；iOS 用 Simulator UDID，只启动一个目标模拟器。iOS 真机及 Harmony 不支持。

```sh
pnpm coverage:native \
  --platform "$PLATFORM" --device "$DEVICE_ID" \
  --app com.yourorgname.app \
  --output build/native-coverage/raw --label 媒体列表
```

要在同一个 App 进程中取多个时刻的数据，直接重复调用即可；每次都保留，不会覆盖之前的快照。
