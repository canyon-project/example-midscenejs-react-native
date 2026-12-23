/** iOS / 鸿蒙 Bundle ID */
export const APP_ID = process.env.APP_ID ?? process.env.IOS_BUNDLE_ID ?? "com.yourorgname.app";

/**
 * Android applicationId。
 * Midscene launch / force-stop / pidof 都用这个。
 */
export const ANDROID_APP_ID = process.env.ANDROID_APP_ID ?? "com.yourorgname.app";

/** Android：用包名启动，由系统解析 MAIN/LAUNCHER */
export const ANDROID_LAUNCH_TARGET = ANDROID_APP_ID;
