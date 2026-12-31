import "react-native-gesture-handler";
import "react-native-reanimated";
import { AppRegistry } from "react-native";

import { startAppCoverage } from "./coverage-client/register.js";
import App from "./src/App";

AppRegistry.registerComponent("app", () => {
  // 先加载 App 模块，再让 client 检查插桩是否已初始化覆盖率数据。
  const component = App;
  startAppCoverage();
  return component;
});
