package com.canyonjs.nativecoverage;

import android.content.pm.ApplicationInfo;
import android.net.Credentials;
import android.net.LocalServerSocket;
import android.net.LocalSocket;
import android.system.ErrnoException;
import android.system.Os;
import android.system.OsConstants;
import android.util.Log;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.annotations.ReactModule;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@ReactModule(name = NativeCanyonNativeCoverageSpec.NAME)
public final class CanyonNativeCoverageModule extends NativeCanyonNativeCoverageSpec {
  private static final String TAG = "CanyonNativeCoverage";
  private static final String SOCKET_PREFIX = "canyon-native-coverage-";
  private static final long REQUEST_TIMEOUT_SECONDS = 12;
  private static final int ROOT_UID = 0;
  private static final int SHELL_UID = 2000;

  private static final class Request {
    final String id = UUID.randomUUID().toString();
    final LocalSocket connection;
    ScheduledFuture<?> timeout;
    boolean delivered;
    boolean responding;

    Request(LocalSocket connection) {
      this.connection = connection;
    }
  }

  private final ReactApplicationContext context;
  private final Object lock = new Object();
  private final ExecutorService responses =
      new ThreadPoolExecutor(
          1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(1),
          task -> new Thread(task, "canyon-coverage-response"));
  private final ScheduledThreadPoolExecutor timeouts =
      new ScheduledThreadPoolExecutor(1, task -> new Thread(task, "canyon-coverage-timeout"));

  private LocalServerSocket server;
  private Request activeRequest;
  private boolean invalidated;

  public CanyonNativeCoverageModule(ReactApplicationContext context) {
    super(context);
    this.context = context;
    timeouts.setRemoveOnCancelPolicy(true);
  }

  @Override
  public void start(Promise promise) {
    if (!isCoverageEnabled()) {
      promise.resolve(false);
      return;
    }

    try {
      boolean started;
      synchronized (lock) {
        started = !invalidated;
        if (started && server == null) {
          LocalServerSocket listener = new LocalServerSocket(SOCKET_PREFIX + context.getPackageName());
          try {
            new Thread(() -> acceptRequests(listener), "canyon-coverage-accept").start();
            server = listener;
          } catch (RuntimeException | Error error) {
            closeListener(listener);
            throw error;
          }
        }
      }
      promise.resolve(started);
    } catch (IOException | SecurityException error) {
      promise.reject("E_NATIVE_COVERAGE_SOCKET", "无法启动覆盖率监听。", error);
    }
  }

  @Override
  public void readRequest(Promise promise) {
    String requestId = "";
    synchronized (lock) {
      if (activeRequest != null && !activeRequest.delivered) {
        activeRequest.delivered = true;
        requestId = activeRequest.id;
      }
    }
    promise.resolve(requestId);
  }

  @Override
  public void respond(String requestId, String json, Promise promise) {
    synchronized (lock) {
      Request request = activeRequest;
      if (request != null && request.delivered && !request.responding
          && request.id.equals(requestId) && json != null) {
        request.responding = true;
        try {
          responses.execute(() -> sendResponse(request, json, promise));
          return;
        } catch (RejectedExecutionException error) {
          closeActiveRequestLocked();
        }
      }
    }
    promise.resolve(false);
  }

  @Override
  public void invalidate() {
    synchronized (lock) {
      invalidated = true;
      stopServerLocked();
      timeouts.shutdownNow();
      responses.shutdown();
    }
    super.invalidate();
  }

  private boolean isCoverageEnabled() {
    return context.getPackageName().endsWith(".coverage")
        && (context.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
  }

  private void acceptRequests(LocalServerSocket listener) {
    IOException failure = null;
    try {
      while (true) {
        LocalSocket connection = listener.accept();
        boolean retained = false;
        try {
          if (!isAdbPeer(connection)) {
            continue;
          }
          synchronized (lock) {
            if (server != listener) {
              return;
            }
            // 每次只保留一个请求；连接本身即为请求，不读取客户端内容。
            if (activeRequest == null) {
              Request request = new Request(connection);
              request.timeout = timeouts.schedule(
                  () -> expireRequest(request), REQUEST_TIMEOUT_SECONDS, TimeUnit.SECONDS);
              activeRequest = request;
              retained = true;
            }
          }
        } finally {
          if (!retained) {
            closeConnection(connection);
          }
        }
      }
    } catch (IOException error) {
      failure = error;
    } finally {
      synchronized (lock) {
        if (server == listener) {
          stopServerLocked();
          if (failure != null) {
            Log.w(TAG, "覆盖率监听已停止。", failure);
          }
        }
      }
    }
  }

  private static boolean isAdbPeer(LocalSocket connection) {
    // 抽象套接字不受文件权限保护；只接受 adbd 的 shell 或 root 身份。
    try {
      Credentials peer = connection.getPeerCredentials();
      return peer != null && (peer.getUid() == SHELL_UID || peer.getUid() == ROOT_UID);
    } catch (IOException error) {
      return false;
    }
  }

  private void sendResponse(Request request, String json, Promise promise) {
    boolean written = false;
    boolean completed;
    try {
      request.connection.getOutputStream().write(json.getBytes(StandardCharsets.UTF_8));
      written = true;
    } catch (IOException error) {
      // 宿主可能已断开，或者超时清理已关闭连接。
    } finally {
      synchronized (lock) {
        completed = activeRequest == request;
        if (completed) {
          closeActiveRequestLocked();
        }
      }
    }
    promise.resolve(written && completed);
  }

  private void expireRequest(Request request) {
    synchronized (lock) {
      if (activeRequest == request) {
        closeActiveRequestLocked();
      }
    }
  }

  private void stopServerLocked() {
    if (server != null) {
      closeListener(server);
      server = null;
    }
    closeActiveRequestLocked();
  }

  private void closeActiveRequestLocked() {
    Request request = activeRequest;
    if (request != null) {
      activeRequest = null;
      request.timeout.cancel(false);
      closeConnection(request.connection);
    }
  }

  private static void closeListener(LocalServerSocket listener) {
    try {
      // 先唤醒另一线程上阻塞的 accept，再释放监听地址。
      Os.shutdown(listener.getFileDescriptor(), OsConstants.SHUT_RDWR);
    } catch (ErrnoException ignored) {
    }
    try {
      listener.close();
    } catch (IOException ignored) {
    }
  }

  private static void closeConnection(LocalSocket connection) {
    try {
      // 宿主以 EOF 判定响应结束；超时或重载时也能中断阻塞中的写入。
      connection.shutdownOutput();
    } catch (IOException ignored) {
    }
    try {
      connection.close();
    } catch (IOException ignored) {
    }
  }
}
