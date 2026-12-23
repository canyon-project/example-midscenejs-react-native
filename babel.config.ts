const nativeCoverage = process.env.NATIVE_COVERAGE === "1";

export default {
  presets: ["module:@react-native/babel-preset"],
  plugins: [
    "react-native-worklets/plugin",
    ...(nativeCoverage
      ? [
          [
            "istanbul",
            {
              include: ["src/**/*.{js,jsx,ts,tsx}"],
              exclude: ["**/*.d.ts", "**/*.test.*", "**/*.spec.*"],
            },
          ],
        ]
      : []),
  ],
};
