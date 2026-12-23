const requestIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const schemaVersion = 1;

export function createRuntime({ native, buildId, runtimeId, getCoverage }) {
  const identity = { schemaVersion, buildId, runtimeId };
  let seq = 0;
  let lastRequestId;
  let checkpointPending = true;
  let busy = false;

  async function snapshot(kind, requestId) {
    const coverage = getCoverage();
    if (!coverage || Object.keys(coverage).length === 0) return false;
    const name = requestId ? `${requestId}.json` : `checkpoint-${runtimeId}.json`;
    return native.writeSnapshot(
      name,
      JSON.stringify({ ...identity, requestId, seq: ++seq, kind, coverage }),
    );
  }

  return {
    register: () => native.writeReady(JSON.stringify(identity)),
    checkpoint: () => {
      checkpointPending = true;
    },
    async poll() {
      if (busy) return;
      busy = true;
      try {
        const raw = await native.readRequest();
        if (raw) {
          let request;
          try {
            request = JSON.parse(raw);
          } catch {
            return;
          }
          if (
            request?.schemaVersion === schemaVersion &&
            request.buildId === buildId &&
            request.runtimeId === runtimeId &&
            typeof request.requestId === "string" &&
            requestIdPattern.test(request.requestId) &&
            request.requestId !== lastRequestId &&
            (await snapshot("flush", request.requestId))
          ) {
            lastRequestId = request.requestId;
          }
        }
        if (checkpointPending && (await snapshot("checkpoint"))) checkpointPending = false;
      } finally {
        busy = false;
      }
    },
  };
}
