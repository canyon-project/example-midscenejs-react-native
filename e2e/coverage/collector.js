import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { createAdaptorServer } from "@hono/node-server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";

const MAX_BODY_BYTES = 16 * 1024 * 1024;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isCounter(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function matchesMap(map, counters, isValid, mapsOptional) {
  if (!isRecord(counters)) return false;
  if (map === undefined && mapsOptional) return Object.values(counters).every(isValid);
  return (
    isRecord(map) &&
    Object.keys(map).length === Object.keys(counters).length &&
    Object.entries(counters).every(([id, count]) => Object.hasOwn(map, id) && isValid(count))
  );
}

function isCoverage(value) {
  if (!isRecord(value)) return false;
  const entries = Object.entries(value);
  return (
    entries.length > 0 &&
    entries.every(([key, file]) => {
      if (!key || !isRecord(file) || file.path !== key) return false;
      // 原有 Canyon 插件将映射留在构建产物里，运行时只保留计数和 buildHash。
      const mapsOptional =
        typeof file.buildHash === "string" &&
        file.buildHash.length > 0 &&
        [file.statementMap, file.fnMap, file.branchMap].every((map) => map === undefined);
      return (
        matchesMap(file.statementMap, file.s, isCounter, mapsOptional) &&
        matchesMap(file.fnMap, file.f, isCounter, mapsOptional) &&
        matchesMap(
          file.branchMap,
          file.b,
          (counts) => Array.isArray(counts) && counts.every(isCounter),
          mapsOptional,
        )
      );
    })
  );
}

async function saveCoverage(outputDir, filename, coverage) {
  const destination = path.resolve(outputDir, filename);
  const temp = `${destination}.tmp`;
  await mkdir(outputDir, { recursive: true });
  try {
    await writeFile(temp, JSON.stringify(coverage), { flag: "wx", mode: 0o600 });
    await rename(temp, destination);
    return destination;
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {});
    throw error;
  }
}

function waitForCommand(waiters, signal, timeoutMs) {
  return new Promise((resolve) => {
    function done() {
      clearTimeout(timer);
      waiters.delete(done);
      signal.removeEventListener("abort", done);
      resolve();
    }
    const timer = setTimeout(done, timeoutMs);
    if (signal.aborted) done();
    else {
      waiters.add(done);
      signal.addEventListener("abort", done);
    }
  });
}

/** 整轮测试共用一个本机服务，供单个 App 实例采集。 */
export async function startCollector({
  port = 0,
  outputDir = ".canyon_output",
  pollTimeoutMs = 20_000,
} = {}) {
  const waiters = new Set();
  const completed = new Set();
  let pending = null;
  let closing = false;
  let closePromise;
  const app = new Hono();

  function wakePolls() {
    for (const wake of waiters) wake();
  }

  app.use("/v1/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (closing) return c.body(null, 410);
    await next();
  });

  app.get("/v1/commands", async (c) => {
    if (!pending) await waitForCommand(waiters, c.req.raw.signal, pollTimeoutMs);
    if (closing) return c.body(null, 410);
    if (!pending || Date.now() >= pending.deadline) return c.body(null, 204);
    // 响应丢失时允许重取相同指令，直到收到快照或请求到期。
    return c.json({ requestId: pending.id, type: "snapshot" });
  });

  app.post("/v1/snapshots", bodyLimit({ maxSize: MAX_BODY_BYTES }), async (c) => {
    const body = await c.req.json().catch(() => null);
    const requestId = body?.requestId;
    if (typeof requestId !== "string" || !requestId) {
      return c.json({ error: "缺少快照请求 ID" }, 400);
    }
    if (completed.has(requestId)) return c.body(null, 204);
    const request = pending;
    if (!request || request.id !== requestId) return c.body(null, 410);
    if (!request.write) {
      if (Date.now() >= request.deadline) return c.body(null, 410);
      if (!isCoverage(body.coverage)) {
        request.finish(new Error("App 未提供有效的 Istanbul 覆盖率，请检查测试包是否已插桩"));
        return c.json({ error: "无有效的 Istanbul 覆盖率" }, 422);
      }
      // 截止时间仅约束接收快照；已开始写盘的请求等原子写入完成。
      clearTimeout(request.timer);
      request.write = saveCoverage(outputDir, request.filename, body.coverage).then(
        (file) => {
          request.finish(null, file);
          return true;
        },
        (cause) => {
          request.finish(new Error("覆盖率快照落盘失败", { cause }));
          return false;
        },
      );
    }
    if (!(await request.write)) return c.json({ error: "覆盖率快照落盘失败" }, 500);
    return c.body(null, 204);
  });

  const server = createAdaptorServer({ fetch: app.fetch });
  const listening = once(server, "listening");
  server.listen(port, "127.0.0.1");
  await listening;

  return {
    url: `http://127.0.0.1:${server.address().port}`,
    async snapshot({ label = "snapshot", timeoutMs = 30_000 } = {}) {
      if (closing) throw new Error("覆盖率 collector 已关闭");
      if (pending) throw new Error("覆盖率 collector 已有一个采集请求");
      if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error("快照超时配置无效");
      return new Promise((resolve, reject) => {
        const id = randomUUID();
        const safeLabel = String(label)
          .replace(/[^a-z0-9_-]/gi, "-")
          .slice(0, 80);
        const request = {
          id,
          deadline: Date.now() + timeoutMs,
          filename: `coverage-${safeLabel}-${id}.json`,
          finish(error, file) {
            clearTimeout(request.timer);
            pending = null;
            if (error) reject(error);
            else {
              completed.add(id);
              resolve(file);
            }
          },
        };
        request.timer = setTimeout(() => {
          request.finish(
            new Error(
              `覆盖率快照超时（${label}，${timeoutMs} ms），请检查 App 和 collector 的连接`,
            ),
          );
        }, timeoutMs);
        pending = request;
        wakePolls();
      });
    },
    close() {
      if (closePromise) return closePromise;
      closing = true;
      wakePolls();
      const write = pending?.write;
      if (!write) pending?.finish(new Error("覆盖率 collector 在采集完成前关闭"));
      closePromise = new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }).then(async () => {
        await write;
      });
      return closePromise;
    },
  };
}
