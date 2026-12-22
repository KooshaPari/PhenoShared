// Machine-state sync plugin for spaces, tabs and panes.
// Upstream Herdr 0.1.21 already shares space/tab/pane documents through hc and
// reloads mods on file change, but exposes no script API for arbitrary pane
// split trees, pane labels, or a queue-ordered event log. This plugin supplies
// that missing portable layer using settings/config + shared state.

const STATE_KEY = "herdr.plugins.state-sync.v1";
const EVENT_KEY = "herdr.plugins.state-sync.events.v1";

function read(host, key, fallback) {
  const value = host.herdr.shared(key);
  return value && typeof value === "object" ? value : fallback;
}

function write(host, key, value) {
  host.herdr.setShared(key, value);
}

function callHerdr(host, name, fallback) {
  const fn = host.herdr?.[name];
  return typeof fn === "function" ? fn() : fallback;
}

function paneTree(host) {
  try {
    return {
      panes: callHerdr(host, "panes", []),
      focused: callHerdr(host, "focused", null),
      layout: callHerdr(host, "layout", null),
    };
  } catch (error) {
    return { panes: [], focused: null, error: String(error?.message || error) };
  }
}

export async function activate(host, config) {
  const machine = typeof config.machine === "string" ? config.machine : "local";
  const maxEvents = Number.isInteger(config.maxEvents) ? config.maxEvents : 500;

  host.registerVerb("state.snapshot", async (event) => {
    const snapshot = {
      machine,
      seq: event.seq || 0,
      at: typeof globalThis.Date === "function" ? Date.now() : 0,
      spaces: callHerdr(host, "spaces", []),
      ...paneTree(host),
    };
    const current = read(host, STATE_KEY, { snapshots: {} });
    current.snapshots[machine] = snapshot;
    write(host, STATE_KEY, current);
    return { snapshot, state: current };
  });

  host.registerVerb("state.event", async (event) => {
    const payload = event.payload || {};
    if (!payload.kind) throw new Error("state.event requires kind");
    const current = read(host, EVENT_KEY, { events: [] });
    current.events.push({
      kind: String(payload.kind),
      machine: payload.machine || machine,
      seq: event.seq || 0,
      at: typeof globalThis.Date === "function" ? Date.now() : 0,
      data: payload.data ?? {},
    });
    current.events = current.events.slice(-maxEvents);
    write(host, EVENT_KEY, current);
    return { accepted: true, count: current.events.length };
  });

  host.registerVerb("state.reconcile", async () => {
    const events = read(host, EVENT_KEY, { events: [] }).events;
    // Queue order wins: apply each event in arrival order, so the last write to
    // a key is authoritative. Ties fall back to larger seq, then arrival.
    const ordered = events
      .map((event, index) => ({ event, index }))
      .sort((a, b) => a.index - b.index || (a.event.seq || 0) - (b.event.seq || 0));
    const merged = {};
    for (const { event } of ordered) {
      if (event.kind === "space" || event.kind === "tab" || event.kind === "pane") {
        merged[event.data?.id || event.kind] = event.data;
      } else if (event.kind === "split" || event.kind === "label" || event.kind === "metadata") {
        merged[`${event.kind}:${event.data?.id || "unknown"}`] = event.data;
      }
    }
    const current = read(host, STATE_KEY, {});
    current.merged = merged;
    write(host, STATE_KEY, current);
    return { merged, events: ordered.length };
  });

  host.registerVerb("state.status", async () => ({
    state: read(host, STATE_KEY, {}),
    events: read(host, EVENT_KEY, { events: [] }).events,
  }));
}

export async function message(payload, host) {
  return { plugin: "state-sync", received: payload };
}
