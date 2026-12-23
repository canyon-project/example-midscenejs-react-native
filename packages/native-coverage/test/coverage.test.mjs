import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import babel from "@babel/core";

import plugin from "../babel.cjs";
import { collect, mergeSnapshots, report } from "../src/collector.mjs";
import { createRuntime } from "../src/runtime.js";

const manifest = {
  schemaVersion: 1,
  buildId: "nc-test",
  platform: "android",
  app: "com.yourorgname.app.coverage",
};
const file = "/repo/src/App.tsx";
const missed = "/repo/src/Lazy.tsx";

function coverage(hit) {
  return { [file]: { path: file, buildHash: "same", s: { 0: hit }, f: {}, b: { 0: [hit, 0] } } };
}

const baseline = {
  ...coverage(0),
  [missed]: { path: missed, buildHash: "same", s: { 0: 0 }, f: {}, b: {} },
};

function harness(runtimeId, getCoverage) {
  const files = new Map();
  const js = createRuntime({
    native: {
      readRequest: async () => files.get("request.json"),
      writeReady: async (json) => !!files.set("ready.json", json),
      writeSnapshot: async (name, json) => !!files.set(name, json),
    },
    buildId: manifest.buildId,
    runtimeId,
    getCoverage,
  });
  return {
    files,
    js,
    adapter: {
      read: async (name) => files.get(name),
      request: async (data) => {
        files.set("request.json", data);
        await js.poll();
      },
    },
  };
}

test("Babel 只给采集入口注入显式启用的构建 ID", async () => {
  const filename = new URL("../src/register.js", import.meta.url).pathname;
  const source = await readFile(filename, "utf8");
  const config = { babelrc: false, configFile: false };
  assert.match(
    babel.transformSync(source, { ...config, filename }).code,
    /__CANYON_NATIVE_COVERAGE_DISABLED__/,
  );
  const enabled = { ...config, plugins: [[plugin, { buildId: manifest.buildId }]] };
  assert.match(
    babel.transformSync(source, { ...enabled, filename }).code,
    /const buildId = "nc-test";/,
  );
  assert.match(
    babel.transformSync(source, { ...enabled, filename: "/repo/src/App.js" }).code,
    /__CANYON_NATIVE_COVERAGE_DISABLED__/,
  );
  assert.throws(
    () => babel.transformSync(source, { ...config, filename, plugins: [[plugin, {}]] }),
    /构建/,
  );
});

test("宿主取回快照和 checkpoint；同一 runtime 不重复计数，未加载模块仍为零", async (t) => {
  const output = await mkdtemp(join(tmpdir(), "canyon-coverage-"));
  t.after(() => rm(output, { recursive: true, force: true }));
  let hits = 1;
  const first = harness("runtime-one", () => coverage(hits));
  await first.js.register();
  const options = { manifest, platform: manifest.platform, output };
  const one = await collect(options, first.adapter);
  hits = 4;
  const two = await collect(options, first.adapter);
  const checkpoint = await collect({ ...options, kind: "checkpoint" }, first.adapter);
  assert.equal(JSON.parse(await readFile(two.path, "utf8")).coverage[file].s[0], 4);
  assert.equal(checkpoint.snapshot.kind, "checkpoint");
  await first.js.poll();
  assert.equal(first.files.size, 5);

  const second = harness("runtime-two", () => coverage(2));
  await second.js.register();
  const three = await collect(options, second.adapter);
  await writeFile(join(output, "manifest.json"), JSON.stringify(manifest));
  await writeFile(join(output, "baseline.json"), JSON.stringify(baseline));
  const result = await report({
    manifestPath: join(output, "manifest.json"),
    input: output,
    output,
  });
  const merged = JSON.parse(await readFile(result.path, "utf8"));
  assert.deepEqual(merged[file].s, { 0: 6 });
  assert.deepEqual(merged[file].b, { 0: [6, 0] });
  assert.equal(merged[missed].s[0], 0);
  assert.deepEqual(result.incomplete, []);
  assert.deepEqual(mergeSnapshots(manifest, baseline, [checkpoint.snapshot]).incomplete, [
    "runtime-one",
  ]);
  assert.throws(
    () => mergeSnapshots(manifest, baseline, [{ ...one.snapshot, buildId: "nc-other" }]),
    /不匹配/,
  );
  three.snapshot.coverage[file].b = { 0: [2] };
  assert.throws(() => mergeSnapshots(manifest, baseline, [three.snapshot]), /分支布局/);
});

test("不将旧构建或未插桩的 JS 运行时当成成功", async () => {
  const output = ".";
  const target = harness("runtime-one", () => undefined);
  const options = { manifest, platform: manifest.platform, timeout: 1, output };
  await assert.rejects(() => collect(options, target.adapter), /READY/);
  await target.js.register();
  await assert.rejects(
    () => collect({ ...options, manifest: { ...manifest, buildId: "nc-old" } }, target.adapter),
    /不匹配/,
  );
  await assert.rejects(() => collect(options, target.adapter), /超时/);
  assert.equal(target.files.size, 2);
});
