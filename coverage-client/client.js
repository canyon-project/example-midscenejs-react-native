const RETRY_MS = 1000;

/** 启动 JS client；返回停止函数，不依赖原生覆盖率模块。 */
export function startCoverageClient({ url }) {
  const baseUrl = url.replace(/\/$/, "");
  const lifetime = new AbortController();
  const { signal } = lifetime;

  function pause() {
    return new Promise((resolve) => {
      function done() {
        clearTimeout(timer);
        signal.removeEventListener("abort", done);
        resolve();
      }
      const timer = setTimeout(done, RETRY_MS);
      if (signal.aborted) done();
      else signal.addEventListener("abort", done);
    });
  }

  async function request(path, timeoutMs, body) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener("abort", abort);
    if (signal.aborted) abort();
    const timer = setTimeout(abort, timeoutMs);
    try {
      return await fetch(`${baseUrl}${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    }
  }

  async function send(body) {
    while (!signal.aborted) {
      try {
        const { status } = await request("/v1/snapshots", 10_000, body);
        // 过期、无覆盖率或落盘失败都是本次请求的终态。
        if (![429, 502, 503, 504].includes(status)) return;
      } catch {
        // 网络超时可能发生在落盘之后；重发同一份已序列化的内容。
      }
      await pause();
    }
  }

  async function poll() {
    let lastRequestId;
    while (!signal.aborted) {
      try {
        const response = await request("/v1/commands", 30_000);
        if (response.status === 204) continue;
        if (!response.ok) throw new Error(`取数指令 HTTP ${response.status}`);
        const { requestId, type } = await response.json();
        if (type !== "snapshot" || typeof requestId !== "string") {
          throw new Error("无效的覆盖率取数指令");
        }
        if (requestId === lastRequestId) {
          await pause();
          continue;
        }
        let body;
        try {
          body = JSON.stringify({ requestId, coverage: globalThis.__coverage__ ?? null });
        } catch {
          body = JSON.stringify({ requestId, coverage: null });
        }
        lastRequestId = requestId;
        await send(body);
      } catch {
        await pause();
      }
    }
  }

  void poll();
  return () => lifetime.abort();
}
