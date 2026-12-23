/* oxlint-disable import/no-commonjs -- Babel 同步构建需要 CommonJS 插件。 */

module.exports = ({ types }, { buildId }) => {
  if (typeof buildId !== "string" || !/^nc-[a-z0-9-]{1,100}$/.test(buildId)) {
    throw new Error("覆盖率构建缺少有效的 NATIVE_COVERAGE_BUILD_ID");
  }
  return {
    name: "canyon-native-coverage-build-id",
    visitor: {
      StringLiteral(node, state) {
        if (
          node.node.value === "__CANYON_NATIVE_COVERAGE_DISABLED__" &&
          state.filename?.replaceAll("\\", "/").endsWith("/native-coverage/src/register.js")
        ) {
          node.replaceWith(types.stringLiteral(buildId));
        }
      },
    },
  };
};
