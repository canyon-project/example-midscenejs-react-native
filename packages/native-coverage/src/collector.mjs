import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";

const exec = promisify(execFile);
const schemaVersion = 1;
const directory = "native-coverage";
const quote = (s) => `'${s.replaceAll("'", "'\\''")}'`;
const fileNamePattern =
  /^(ready|request|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|checkpoint-[a-z0-9-]{8,80})\.json$/;
const runtimeIdPattern = /^[a-z0-9-]{8,80}$/;

async function run(program, args) {
  const { stdout } = await exec(program, args, {
    encoding: "utf8",
    timeout: 10000,
    maxBuffer: 32 * 1024 * 1024,
  });
  return stdout;
}

async function readOptional(path) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return "";
  }
}

async function writeAtomic(path, contents) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, contents, { flag: "wx" });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function createTransport({ platform, device, app }) {
  if (
    !device ||
    !/^[A-Za-z0-9.:-]+$/.test(device) ||
    !/^[A-Za-z0-9_]+(?:[.-][A-Za-z0-9_]+)+$/.test(app)
  ) {
    throw new Error("请提供有效的设备序列号或 UDID，以及应用 ID");
  }
  const checked = (name) => {
    if (!fileNamePattern.test(name)) throw new Error("无效的覆盖率文件名");
    return name;
  };
  if (platform === "android") {
    const invoke = (command) =>
      run("adb", ["-s", device, "shell", "-T", `run-as ${quote(app)} sh -c ${quote(command)}`]);
    return {
      read(name) {
        const file = `files/${directory}/${checked(name)}`;
        return invoke(`if [ -f ${quote(file)} ]; then cat ${quote(file)}; fi`);
      },
      async request(json) {
        const dir = `files/${directory}`;
        const temp = `${dir}/request-${randomUUID()}.tmp`;
        await invoke(
          `mkdir -p ${dir} && printf '%s' ${quote(json)} > ${temp} && mv ${temp} ${dir}/request.json`,
        );
      },
    };
  }
  if (platform === "ios") {
    if (!/^[0-9A-Fa-f-]{36}$/.test(device)) throw new Error("iOS 只支持指定 UDID 的模拟器");
    const container = (
      await run("xcrun", ["simctl", "get_app_container", device, app, "data"])
    ).trim();
    if (!container.startsWith("/")) throw new Error("无法定位 iOS 模拟器应用容器");
    const dir = join(container, "Library", "Application Support", directory);
    return {
      read: (name) => readOptional(join(dir, checked(name))),
      async request(json) {
        await mkdir(dir, { recursive: true });
        await writeAtomic(join(dir, "request.json"), json);
      },
    };
  }
  throw new Error("只支持 android 和 ios");
}

export async function readManifest(path) {
  const manifest = JSON.parse(await readFile(path, "utf8"));
  if (manifest.schemaVersion !== schemaVersion || !/^nc-[a-z0-9-]+$/.test(manifest.buildId)) {
    throw new Error("无效的覆盖率构建清单");
  }
  return manifest;
}

function assertIdentity(value, buildId, runtimeId) {
  if (
    value?.schemaVersion !== schemaVersion ||
    value.buildId !== buildId ||
    !runtimeIdPattern.test(value.runtimeId ?? "") ||
    (runtimeId && value.runtimeId !== runtimeId)
  ) {
    throw new Error("快照/运行时与构建清单不匹配；请安装对应的测试包");
  }
}

export async function collect(
  { manifest, platform, app, device, output, timeout = 12000, kind = "flush" },
  transport,
) {
  const target = app ?? manifest.app;
  if (platform !== manifest.platform || target !== manifest.app)
    throw new Error("目标平台或应用 ID 与构建清单不匹配");
  const adapter = transport ?? (await createTransport({ platform, device, app: target }));
  const start = Date.now();
  const ready = await adapter.read("ready.json");
  if (!ready) throw new Error("App 尚未发布覆盖率 READY；请先运行同批测试包");
  const identity = JSON.parse(ready);
  assertIdentity(identity, manifest.buildId);
  const { runtimeId } = identity;
  const requestId = kind === "flush" ? randomUUID() : undefined;
  if (requestId) await adapter.request(JSON.stringify({ ...identity, requestId }));
  const name = requestId ? `${requestId}.json` : `checkpoint-${runtimeId}.json`;
  do {
    const raw = await adapter.read(name);
    if (raw) {
      const snapshot = JSON.parse(raw);
      assertIdentity(snapshot, manifest.buildId, runtimeId);
      if (
        snapshot.kind !== kind ||
        snapshot.requestId !== requestId ||
        !Number.isSafeInteger(snapshot.seq) ||
        snapshot.seq < 1 ||
        !snapshot.coverage ||
        Object.keys(snapshot.coverage).length === 0
      ) {
        throw new Error("无效的原生覆盖率快照");
      }
      await mkdir(output, { recursive: true });
      const path = join(output, `${manifest.buildId}-${runtimeId}-${snapshot.seq}-${kind}.json`);
      await writeAtomic(path, raw);
      return { path, snapshot };
    }
    if (!requestId) break;
    await sleep(200);
  } while (Date.now() - start < timeout);
  throw new Error(
    requestId
      ? "等待覆盖率快照超时；请确认 App 前台运行且业务代码已插桩"
      : "没有已保存的覆盖率 checkpoint",
  );
}

function addHits(base, hits) {
  if (!hits || Object.keys(base).length !== Object.keys(hits).length)
    throw new Error("计数器布局与基线不匹配");
  for (const key of Object.keys(base)) {
    if (!Object.hasOwn(hits, key)) throw new Error("计数器布局与基线不匹配");
    if (Array.isArray(base[key])) {
      if (!Array.isArray(hits[key]) || base[key].length !== hits[key].length)
        throw new Error("分支布局与基线不匹配");
      addHits(base[key], hits[key]);
    } else {
      if (!Number.isSafeInteger(hits[key]) || hits[key] < 0) throw new Error("无效的计数器值");
      base[key] += hits[key];
    }
  }
}

export function mergeSnapshots(manifest, baseline, snapshots) {
  const latest = new Map();
  for (const snapshot of snapshots) {
    assertIdentity(snapshot, manifest.buildId);
    if (
      !Number.isSafeInteger(snapshot.seq) ||
      snapshot.seq < 1 ||
      !["flush", "checkpoint"].includes(snapshot.kind) ||
      !snapshot.coverage ||
      Object.keys(snapshot.coverage).length === 0
    )
      throw new Error("无效的快照");
    if ((latest.get(snapshot.runtimeId)?.seq ?? 0) < snapshot.seq)
      latest.set(snapshot.runtimeId, snapshot);
  }
  if (!latest.size) throw new Error("没有可合并的覆盖率快照");
  const coverage = structuredClone(baseline);
  for (const snapshot of latest.values()) {
    for (const [path, hits] of Object.entries(snapshot.coverage)) {
      if (!Object.hasOwn(coverage, path) || coverage[path].buildHash !== hits.buildHash)
        throw new Error(`快照文件与基线不匹配：${path}`);
      for (const counter of ["s", "f", "b"]) addHits(coverage[path][counter], hits[counter]);
    }
  }
  const incomplete = [...latest.values()]
    .filter(({ kind }) => kind === "checkpoint")
    .map(({ runtimeId }) => runtimeId);
  return { coverage, incomplete };
}

export async function report({ manifestPath, input, output }) {
  const manifest = await readManifest(manifestPath);
  const baseline = JSON.parse(await readFile(join(dirname(manifestPath), "baseline.json"), "utf8"));
  const names = (await readdir(input)).filter(
    (name) => name.startsWith(`${manifest.buildId}-`) && name.endsWith(".json"),
  );
  const snapshots = await Promise.all(
    names.map(async (name) => JSON.parse(await readFile(join(input, name), "utf8"))),
  );
  const { coverage, incomplete } = mergeSnapshots(manifest, baseline, snapshots);
  await mkdir(output, { recursive: true });
  const path = join(output, "coverage-final.json");
  await writeAtomic(path, JSON.stringify(coverage));
  return { path, incomplete };
}
