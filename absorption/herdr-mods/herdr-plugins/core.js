// Shared no-build core: config, plugin loading, hot reload, protocol verbs.
// Imported by main.js and by the Node/Bun test harness.

/** @typedef {{id:string, enabled?:boolean, source?:string, config?:Record<string, unknown>}} PluginDecl */
/** @typedef {{id:string, version:number, verbs:string[], activate:Function, message?:Function}} PluginModule */

const CORE_KEY = "herdr.plugins.core.v1";
const DEFAULT_CONFIG = {
  plugins: [
    { id: "revive", enabled: true, source: "plugins/revive.js" },
    { id: "state-sync", enabled: true, source: "plugins/state-sync.js" },
  ],
};

/**
 * A tiny key/value env for tests. Live Herdr supplies readTextFile,
 * writeTextFile, watchFolder and setShared; tests supply in-memory versions.
 */
export function createHost(herdr) {
  const host = {
    herdr,
    plugins: new Map(),
    verbs: new Map(),
    status: null,
    configText: null,
    watch: null,
    generation: 0,
    dirty: [],
  };
  host.registerVerb = (verb, handler, options) => registerVerb(host, verb, handler, options);
  host.dispatchVerb = (envelope) => dispatchVerb(host, envelope);
  return host;
}

/** Returns the deduplicated verb map. Built-ins cannot be replaced by plugins. */
export function registerVerb(host, verb, handler, { builtin = false } = {}) {
  const current = host.verbs.get(verb);
  if (current && current.builtin && !builtin) {
    throw new Error(`verb "${verb}" is reserved`);
  }
  host.verbs.set(verb, { verb, handler, builtin });
  return host.verbs;
}

/** Runs a verb after normalising its envelope into a queue-ordered event. */
export async function dispatchVerb(host, envelope) {
  if (!envelope || typeof envelope !== "object") throw new Error("envelope must be an object");
  const verb = typeof envelope.verb === "string" ? envelope.verb : "";
  const entry = host.verbs.get(verb);
  if (!entry) throw new Error(`unknown verb "${verb}"`);
  const event = {
    verb,
    seq: typeof envelope.seq === "number" ? envelope.seq : 0,
    payload: envelope.payload ?? {},
    source: envelope.source ?? "cli",
  };
  return await entry.handler(event, host);
}

function normaliseConfig(text) {
  const parsed = JSON.parse(text);
  const config = parsed && typeof parsed === "object" ? parsed : {};
  if (!Array.isArray(config.plugins)) throw new Error('config must have a "plugins" array');
  const seen = new Set();
  const plugins = [];
  for (const decl of config.plugins) {
    if (!decl || typeof decl.id !== "string" || !decl.id) throw new Error("plugin id must be a string");
    if (seen.has(decl.id)) throw new Error(`duplicate plugin id "${decl.id}"`);
    seen.add(decl.id);
    plugins.push({
      id: decl.id,
      enabled: decl.enabled !== false,
      source: typeof decl.source === "string" ? decl.source : `plugins/${decl.id}.js`,
      config: decl.config && typeof decl.config === "object" ? decl.config : {},
    });
  }
  return { plugins };
}

function configVersion(configText, sourceTexts) {
  let hash = 2166136261;
  for (const text of [configText, ...Object.values(sourceTexts).sort()]) {
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
  }
  return hash >>> 0;
}

/**
 * Loads enabled plugin modules from config, replaces the active set, and
 * returns a status object. A bad plugin is reported and skipped; a bad config
 * keeps the previous generation active.
 */
export async function reloadPlugins(host, { configPath, readText, importModule }) {
  let configText;
  try {
    configText = (await readText(configPath)) ?? JSON.stringify(DEFAULT_CONFIG, null, 2) + "\n";
  } catch (error) {
    configText = JSON.stringify(DEFAULT_CONFIG, null, 2) + "\n";
  }

  let config;
  try {
    config = normaliseConfig(configText);
  } catch (error) {
    host.status = { ok: false, error: `config: ${error.message}`, plugins: [], verbs: [] };
    return host.status;
  }

  const sourceTexts = {};
  const modules = new Map();
  const errors = [];
  for (const decl of config.plugins) {
    if (!decl.enabled) continue;
    try {
      const source = await readText(decl.source);
      if (source === null || source === undefined) throw new Error(`missing source ${decl.source}`);
      sourceTexts[decl.source] = source;
      const mod = await importModule(decl.source, source);
      if (!mod || typeof mod.activate !== "function") throw new Error("plugin has no activate()");
      modules.set(decl.id, { decl, mod });
    } catch (error) {
      errors.push(`${decl.id}: ${error.message}`);
    }
  }

  const generation = configVersion(configText, sourceTexts);
  const next = createHost(host.herdr);
  next.generation = generation;
  for (const [id, { decl, mod }] of modules) {
    const pluginHost = createHost(host.herdr);
    pluginHost.generation = generation;
    pluginHost.config = decl.config;
    registerVerb(pluginHost, "plugin.message", async (event) => {
      if (typeof mod.message !== "function") return { ignored: true, plugin: id };
      return await mod.message(event.payload, pluginHost);
    }, { builtin: true });
    await mod.activate(pluginHost, decl.config);
    for (const [verb, entry] of pluginHost.verbs) registerVerb(next, verb, entry.handler);
    next.plugins.set(id, {
      id,
      source: decl.source,
      config: decl.config,
      verbs: [...pluginHost.verbs.keys()],
    });
  }

  host.verbs = next.verbs;
  host.plugins = next.plugins;
  host.generation = generation;
  host.configText = configText;
  host.status = {
    ok: errors.length === 0,
    generation,
    plugins: [...host.plugins.values()],
    verbs: [...host.verbs.keys()],
    errors,
  };
  return host.status;
}

/** Builds the shared-status object Herdr mods can read from setShared. */
export function statusSnapshot(host) {
  return {
    generation: host.generation,
    plugins: [...host.plugins.values()],
    verbs: [...host.verbs.keys()],
    status: host.status,
  };
}
