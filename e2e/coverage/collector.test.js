import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { startCoverageClient } from "../../coverage-client/client.js";
import { startCollector } from "./collector.js";

function coverageAt(count) {
  const file = "/app/src/App.tsx";
  const location = { start: { line: 1, column: 0 }, end: { line: 1, column: 10 } };
  return {
    [file]: {
      path: file,
      statementMap: { 0: location },
      fnMap: {},
      branchMap: {},
      s: { 0: count },
      f: {},
      b: {},
    },
  };
}

async function fixture(t, { brokenOutput = false } = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "canyon-coverage-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const outputDir = path.join(dir, "output");
  if (brokenOutput) await writeFile(outputDir, "不是目录");
  const collector = await startCollector({ outputDir, pollTimeoutMs: 50 });
  t.after(() => collector.close());
  const { url } = collector;
  return {
    collector,
    outputDir,
    get: () => fetch(`${url}/v1/commands`),
    post: (requestId, coverage) =>
      fetch(`${url}/v1/snapshots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, coverage }),
      }),
    snapshot: (options) => collector.snapshot({ timeoutMs: 3_000, ...options }),
  };
}

test(
  "同一个 JS client 可采两次；确认丢失时重发原始快照，不重复落盘",
  { timeout: 8_000 },
  async (t) => {
    const { collector, outputDir, snapshot } = await fixture(t);
    globalThis.__coverage__ = coverageAt(1);
    t.after(() => {
      delete globalThis.__coverage__;
    });
    const fetchImpl = globalThis.fetch;
    const attempts = [];
    let markRetried;
    const retried = new Promise((resolve) => {
      markRetried = resolve;
    });
    t.mock.method(globalThis, "fetch", async (url, options) => {
      const response = await fetchImpl(url, options);
      if (options?.method === "POST") {
        attempts.push({ body: options.body, status: response.status });
        if (attempts.length === 1) {
          globalThis.__coverage__ = coverageAt(2);
          throw new Error("模拟 POST 确认丢失");
        }
        if (attempts.length === 2) markRetried();
      }
      return response;
    });
    const stop = startCoverageClient({ url: collector.url });
    t.after(stop);

    const first = await snapshot({ label: "first" });
    assert.deepEqual(JSON.parse(await readFile(first, "utf8")), coverageAt(1));
    await retried;
    assert.equal(attempts[0].status, 204);
    assert.deepEqual(attempts[1], attempts[0]);
    assert.deepEqual(await readdir(outputDir), [path.basename(first)]);

    const second = await snapshot({ label: "second" });
    assert.notEqual(first, second);
    assert.deepEqual(JSON.parse(await readFile(second, "utf8")), coverageAt(2));
    assert.deepEqual(
      (await readdir(outputDir)).sort(),
      [path.basename(first), path.basename(second)].sort(),
    );
  },
);

test("不带鉴权信息即可取指令与提交；拒绝未知请求 ID", async (t) => {
  const { get, post, snapshot } = await fixture(t);
  assert.equal((await get()).status, 204);
  const poll = get();
  const saved = snapshot();
  await assert.rejects(snapshot(), /已有一个采集请求/);
  const command = await (await poll).json();
  assert.equal(command.type, "snapshot");
  assert.deepEqual(await (await get()).json(), command);
  assert.equal((await post("unknown", coverageAt(1))).status, 410);
  const submissions = await Promise.all([
    post(command.requestId, coverageAt(1)),
    post(command.requestId, coverageAt(1)),
  ]);
  assert.deepEqual(
    submissions.map(({ status }) => status),
    [204, 204],
  );
  assert.deepEqual(JSON.parse(await readFile(await saved, "utf8")), coverageAt(1));
});

test("原样保存 Canyon 插桩生成的无映射快照", async (t) => {
  const { get, post, snapshot } = await fixture(t);
  const file = "/app/src/App.tsx";
  const coverage = { [file]: { path: file, s: { 0: 2 }, f: {}, b: {}, buildHash: "build" } };
  const saved = snapshot();
  const { requestId } = await (await get()).json();
  assert.equal((await post(requestId, coverage)).status, 204);
  assert.deepEqual(JSON.parse(await readFile(await saved, "utf8")), coverage);
});

test("App 未回应则超时，不接受过期快照", async (t) => {
  const { get, post, snapshot, outputDir } = await fixture(t);
  const expired = assert.rejects(snapshot({ timeoutMs: 500 }), /覆盖率快照超时/);
  const { requestId } = await (await get()).json();
  await expired;
  assert.equal((await post(requestId, coverageAt(1))).status, 410);
  await assert.rejects(readdir(outputDir), { code: "ENOENT" });
});

test("App 没有有效覆盖率时明确失败，不写空文件", async (t) => {
  const { collector, snapshot, outputDir } = await fixture(t);
  const stop = startCoverageClient({ url: collector.url });
  t.after(stop);
  await assert.rejects(snapshot(), /未提供有效的 Istanbul 覆盖率/);
  await assert.rejects(readdir(outputDir), { code: "ENOENT" });
});

test("关闭 collector 时结束待处理的采集请求", async (t) => {
  const { collector, snapshot } = await fixture(t);
  const cancelled = assert.rejects(snapshot(), /采集完成前关闭/);
  await collector.close();
  await cancelled;
});

test("写盘失败时 runner 和 App 都收到错误", async (t) => {
  const { get, post, snapshot } = await fixture(t, { brokenOutput: true });
  const failed = assert.rejects(snapshot(), /覆盖率快照落盘失败/);
  const { requestId } = await (await get()).json();
  assert.equal((await post(requestId, coverageAt(1))).status, 500);
  await failed;
});
