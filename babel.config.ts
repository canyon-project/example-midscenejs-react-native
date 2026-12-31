export default {
  presets: ["module:@react-native/babel-preset"],
  plugins: [
    "react-native-worklets/plugin",
    "istanbul",
    [
      "@canyonjs",
      {
        ci: true,
        keepMap: true,
      },
    ],
  ],
};
