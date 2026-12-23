package com.canyonjs.nativecoverage;

import android.content.pm.ApplicationInfo;
import android.system.ErrnoException;
import android.system.Os;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.annotations.ReactModule;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

@ReactModule(name = NativeCanyonNativeCoverageSpec.NAME)
public final class CanyonNativeCoverageModule extends NativeCanyonNativeCoverageSpec {
  private static final Pattern SNAPSHOT_NAME =
      Pattern.compile("(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|checkpoint-[a-z0-9-]{8,80})\\.json");

  // 多个 JS runtime 共用应用沙箱；使用同一后台队列串行处理文件操作。
  private static final Executor IO =
      Executors.newSingleThreadExecutor(task -> new Thread(task, "canyon-native-coverage"));

  private final ReactApplicationContext context;

  public CanyonNativeCoverageModule(ReactApplicationContext context) {
    super(context);
    this.context = context;
  }

  @Override
  public void readRequest(Promise promise) {
    if (!isDebuggable()) {
      promise.resolve("");
      return;
    }

    IO.execute(
        () -> {
          try {
            promise.resolve(readRequestFile(new File(coverageDirectory(), "request.json")));
          } catch (IOException | SecurityException error) {
            promise.reject("E_NATIVE_COVERAGE_IO", "无法读取覆盖率请求。", error);
          }
        });
  }

  @Override
  public void writeReady(String json, Promise promise) {
    if (!isDebuggable()) {
      promise.resolve(false);
      return;
    }
    writeCoverageFile("ready.json", json, promise);
  }

  @Override
  public void writeSnapshot(String name, String json, Promise promise) {
    if (!isDebuggable()) {
      promise.resolve(false);
      return;
    }
    if (name == null || !SNAPSHOT_NAME.matcher(name).matches()) {
      promise.reject("E_NATIVE_COVERAGE_FILENAME", "覆盖率快照文件名无效。");
      return;
    }
    writeCoverageFile(name, json, promise);
  }

  private boolean isDebuggable() {
    return (context.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
  }

  private File coverageDirectory() throws IOException {
    File filesDirectory = context.getFilesDir();
    if (filesDirectory == null) {
      throw new IOException("找不到 App 的沙箱文件目录。");
    }
    return new File(filesDirectory, "native-coverage");
  }

  private static String readRequestFile(File request) throws IOException {
    FileInputStream input;
    try {
      input = new FileInputStream(request);
    } catch (FileNotFoundException error) {
      if (!request.exists()) {
        return "";
      }
      throw error;
    }

    try (BufferedReader reader =
        new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8))) {
      StringBuilder json = new StringBuilder();
      char[] buffer = new char[4096];
      int count;
      while ((count = reader.read(buffer)) != -1) {
        json.append(buffer, 0, count);
      }
      return json.toString();
    }
  }

  private void writeCoverageFile(String name, String json, Promise promise) {
    IO.execute(
        () -> {
          try {
            writeAtomically(coverageDirectory(), name, json);
            promise.resolve(true);
          } catch (IOException | ErrnoException | SecurityException error) {
            promise.reject("E_NATIVE_COVERAGE_IO", "无法写入覆盖率文件。", error);
          }
        });
  }

  private static void writeAtomically(File directory, String name, String json)
      throws IOException, ErrnoException {
    if (!directory.mkdirs() && !directory.isDirectory()) {
      throw new IOException("无法创建覆盖率目录。");
    }

    File temporary = File.createTempFile(".coverage-", ".tmp", directory);
    try {
      try (FileOutputStream stream = new FileOutputStream(temporary);
          OutputStreamWriter writer = new OutputStreamWriter(stream, StandardCharsets.UTF_8)) {
        writer.write(json);
        writer.flush();
        stream.getFD().sync();
      }
      // 同目录 rename 原子替换目标，宿主只会读到完整文件。
      Os.rename(temporary.getAbsolutePath(), new File(directory, name).getAbsolutePath());
    } finally {
      temporary.delete();
    }
  }
}
