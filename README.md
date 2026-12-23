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
