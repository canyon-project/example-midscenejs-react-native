const nativeCoverage = process.env.NATIVE_COVERAGE === "1";

export default {
  presets: ["module:@react-native/babel-preset"],
  plugins: [
    "react-native-worklets/plugin",
    ...(nativeCoverage
      ? [
          ["@canyonjs/native-coverage/babel", { buildId: process.env.NATIVE_COVERAGE_BUILD_ID }],
          [
            "istanbul",
            {
              include: ["src/**/*.{js,jsx,ts,tsx}"],
              exclude: ["**/*.d.ts", "**/*.test.*", "**/*.spec.*"],
            },
          ],
          ["@canyonjs", { ci: true, buildTarget: `rn-${process.env.NATIVE_COVERAGE_PLATFORM}` }],
        ]
      : []),
  ],
};
