# 开发环境

只在 macOS、linux 上开发、调试 Android 和 iOS，不在 Windows 上开发调试。

`android/` 和 `ios/` 里不要保留或新增 Windows 专用的开发调试脚本和代码，例如 `gradlew.bat`，以及 Cygwin、MSYS、MinGW 的路径转换。macOS 使用的 `android/gradlew` 保留。

# 语言

代码注释、文档（`docs/`、`README`、`AGENT.md`、workflow 说明等）、用户可见的说明文案，一律用中文。标识符（变量名、函数名、类型名、文件名）继续用英文。
