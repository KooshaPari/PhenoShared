// Revive plugin: regenerate a lost kept terminal through hc, without touching
// compiled jcode/kcode. The queue is persisted in Herdr shared state and is
// replayed verb-first after a config/file reload.

const KEY = "herdr.plugins.revive.queue.v1";
const DEFAULT_COMMAND = ["powershell.exe", "-NoLogo", "-NoProfile"];

function readQueue(host) {
  const value = host.herdr.shared(KEY);
  return Array.isArray(value) ? value : [];
}

function writeQueue(host, queue) {
  host.herdr.setShared(KEY, queue.slice(-200));
}

export async function activate(host, config) {
  const command = Array.isArray(config.command) && config.command.length
    ? config.command
    : DEFAULT_COMMAND;

  host.registerVerb("revive.queue", async (event) => {
    const payload = event.payload || {};
    const terminal = String(payload.terminal || "").trim();
    if (!terminal) throw new Error("revive.queue requires terminal");
    const queue = readQueue(host);
    const existing = queue.find((item) => item.terminal === terminal);
    const seq = Math.max(event.seq || 0, existing?.seq || 0);
    if (existing) {
      existing.seq = seq;
      existing.status = "queued";
    } else {
      queue.push({
        terminal,
        command: Array.isArray(payload.command) ? payload.command : command,
        cwd: typeof payload.cwd === "string" ? payload.cwd : null,
        labels: payload.labels && typeof payload.labels === "object" ? payload.labels : {},
        seq,
        status: "queued",
      });
    }
    writeQueue(host, queue);
    return { queued: true, terminal, seq };
  });

  host.registerVerb("revive.replay", async () => {
    const queue = readQueue(host);
    const attempts = [];
    for (const item of queue) {
      if (item.status === "revived") continue;
      const args = ["run", "--bg", "--keep", "--name", item.terminal, ...item.command];
      let result;
      try {
        result = await host.herdr.hc(args);
        item.status = result.code === 0 ? "revived" : "failed";
      } catch (error) {
        item.status = "failed";
        result = { code: 1, stdout: "", stderr: String(error?.message || error) };
      }
      attempts.push({ terminal: item.terminal, status: item.status, code: result.code });
    }
    writeQueue(host, queue);
    return { attempts, pending: queue.filter((item) => item.status !== "revived").length };
  });

  host.registerVerb("revive.status", async () => ({ queue: readQueue(host) }));
}

export async function message(payload, host) {
  return { plugin: "revive", received: payload };
}
