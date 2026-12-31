1. 将安卓、ios的包名改成com.yourorgname.app
2. 编写github流水线冒烟测试，不用本地测，本地没环境

pnpm install @react-native-oh/react-native-harmony@0.86.2 @react-native-oh/react-native-harmony-cli@0.86.2

## Web 冒烟测试

测试使用 `web/dist` 的生产构建，不启动 Vite 开发服务器。Playwright 启动 Chromium 并运行用例，Midscene 负责读取界面元素和点击；不需要模型密钥。安装项目依赖后，可直接运行：

```sh
pnpm exec vite build --config web/vite.config.ts
pnpm exec playwright install --only-shell chromium
pnpm exec playwright test --config e2e/playwright.config.ts
```

## Android / iOS 冒烟覆盖率

Android 和 iOS 冒烟任务沿用原来的 Release 打包流程，是否插桩由项目现有配置决定。`index.js` 在 App 加载后发现已有 `globalThis.__coverage__` 才启动纯 JS client。Vitest 在宿主启动本机 Hono collector，首页校验后采一次，`afterEach` 再采一次，等原子落盘后才关闭 App。

快照保存在 `.canyon_output/coverage-<平台>-<采集点>-<请求 ID>.json`。CI 分别上传 `canyon-coverage-android`、`canyon-coverage-ios` 两个 artifact，即使用例失败也会保留已成功落盘的快照。快照保留插桩生成的原始对象，计数累计，不合并、不上传 Canyon。原有 Canyon 插桩如果生成了 `coverage-final-init-*.json` 映射文件，CI 也会一并保留。冒烟结束后会执行 `npx nyc report --reporter=html --temp-dir=./.canyon_output`，把生成的 `coverage/` HTML 报告放进同一 artifact；打开其中的 `coverage/index.html` 即可查看。HTML 报告需要运行时快照带上 Istanbul 映射，因此 Canyon 插桩开启了 `keepMap`。

已配置模拟器及原有冒烟环境时，可以用以下命令构建并运行测试包；不需要设备验证采集协议时，单独运行 `pnpm test:coverage`。

```sh
bash e2e/scripts/run-android-smoke.sh
bash e2e/scripts/run-ios-smoke.sh
```

采集端口和设备访问地址在 `coverage-client/config.js` 中配置，不生成构建配置文件。Collector 默认监听宿主 `127.0.0.1:17345`：Android 用 `adb reverse`，CI 使用默认允许回环 HTTP 的 Android 17 模拟器，不改 APK 网络策略；iOS 模拟器用 `localhost`。Android 旧版本的 Release 包若不允许明文 HTTP，以及 iPhone 真机，应配置设备可访问的 HTTPS 测试地址，由隔离测试网络的网关转发。接口无鉴权，不要暴露到公网。

如果不用 Midscene，可以直接通过 `e2e/coverage/collector.js` 的 `startCollector()` 启动服务，再调用 `snapshot({ label })` 和 `close()`。每个 collector 对应一个 App 实例；并行测试时使用不同端口。等待 `snapshot()` 返回文件路径后再停止 App。
