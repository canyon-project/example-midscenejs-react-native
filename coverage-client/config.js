export const collectorPort = 17345;

// 设备访问的地址；Android 通过 adb reverse，iOS 模拟器直连宿主。
export const collectorUrls = {
  android: `http://127.0.0.1:${collectorPort}`,
  ios: `http://localhost:${collectorPort}`,
};
