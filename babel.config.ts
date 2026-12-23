export default {
  presets: ["module:@react-native/babel-preset"],
  // Reanimated 4 的 worklet 转换必须放在最后
  plugins: ["react-native-worklets/plugin"],
};
