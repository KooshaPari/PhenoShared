// Entrypoint. Tokens are read from the environment and are never logged, never written to
// disk, and never baked into a URL (PhenoBot rejects URL credentials outright).
//
//   WAKE_RECEIVER_TOKEN   (required) bearer token PhenoBot must present
//   WAKE_RECEIVER_PORT    (optional, default 3211) loopback port
//   WAKE_RECEIVER_STATE   (optional, default ./state/receipts) durable receipt root
//   WAKE_RECEIVER_DRY_RUN "1" to prove transport without moving panes
//   WAKE_RECEIVER_PERSONAS_JSON  {"jcode":{"label":"Port"}} persona -> pane bindings

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { createReceiver, createWakeServer } from "./server.js";
import { ReceiptStore } from "./store.js";
import { createHerdrWaker, noopWaker } from "./herdr.js";
import { PHENOBOT_PERSONAS } from "./receipt.js";

/**
 * @param {NodeJS.ProcessEnv} env
 */
export function readConfig(env) {
  const token = env.WAKE_RECEIVER_TOKEN;
  if (!token) throw new Error("WAKE_RECEIVER_TOKEN is required");

  const port = Number(env.WAKE_RECEIVER_PORT ?? "3211");
  // 0 is allowed and means "let the OS pick an ephemeral port". The bound port is printed
  // on the listening line, so a supervisor (or a test) can discover it without a TOCTOU
  // race against a port it probed and released. Negative/oversized/non-integer are refused.
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error("WAKE_RECEIVER_PORT must be an integer 0-65535 (0 = ephemeral)");
  }

  const dryRun = env.WAKE_RECEIVER_DRY_RUN === "1";
  const stateDir = env.WAKE_RECEIVER_STATE ?? new URL("../state/receipts/", import.meta.url).pathname;

  /** @type {Record<string, {label?: string, agent?: string}>} */
  let personaMap = {};
  if (env.WAKE_RECEIVER_PERSONAS_JSON) {
    const parsed = JSON.parse(env.WAKE_RECEIVER_PERSONAS_JSON);
    for (const [persona, binding] of Object.entries(parsed)) {
      if (!PHENOBOT_PERSONAS.includes(persona)) {
        throw new Error(`WAKE_RECEIVER_PERSONAS_JSON: unknown persona ${persona}`);
      }
      personaMap[persona] = binding;
    }
  }

  return { token, port, dryRun, stateDir, personaMap };
}

/**
 * @param {NodeJS.ProcessEnv} [env]
 */
export function main(env = process.env) {
  const config = readConfig(env);
  const store = new ReceiptStore(config.stateDir);
  const waker = config.dryRun ? noopWaker : createHerdrWaker({ personaMap: config.personaMap });
  const handler = createReceiver({
    store,
    waker,
    token: config.token,
    // Log receipt identity only. The token is never passed to the logger.
    logger: {
      info: (msg, meta) => console.log(`[wake] ${msg}`, meta ?? {}),
      warn: (msg, meta) => console.warn(`[wake] ${msg}`, meta ?? {}),
    },
  });

  const server = createWakeServer(handler, { port: config.port, host: "127.0.0.1" });
  // A failed bind (EADDRINUSE, EACCES) raises an async 'error', not a throw. Without this
  // the process would print nothing and exit 0, and a supervisor would read that clean exit
  // as "healthy" while no receiver exists. Fail loudly and non-zero instead.
  server.on("error", (error) => {
    console.error(`[wake] could not bind http://127.0.0.1:${config.port}: ${/** @type {Error} */ (error).message}`);
    process.exit(1);
  });
  server.on("listening", () => {
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : config.port;
    console.log(`[wake] listening on http://127.0.0.1:${port}/wake (loopback only)`);
    console.log(`[wake] durable receipts: ${config.stateDir}`);
    console.log(`[wake] mode: ${config.dryRun ? "DRY RUN (no pane is ever raised)" : "live herdr wake"}`);
    console.log(`[wake] bound personas: ${Object.keys(config.personaMap).join(", ") || "(none)"}`);
    // Tell the operator exactly which env vars point PhenoBot here. No secrets in output.
    console.log(`[wake] point PhenoBot at it with BRIDGE_WAKE_URL_<KEY> and BRIDGE_TOKEN_<KEY>`);
  });
  return server;
}

// Only auto-start when executed directly, so tests can import without binding a port.
//
// This MUST compare resolved realpaths. `import.meta.url` is the resolved realpath of
// this module; `process.argv[1]` is the path AS TYPED. Comparing them directly fails
// whenever the two differ -- a symlinked parent directory, a symlinked launch path, a
// launcher that resolves paths (npx, bun wrappers, some launchd ProgramArguments forms).
// That failure is silent and fatal: main() never runs, the process prints nothing, exits
// 0, and binds no port, so there is no wake path at all.
function isEntrypoint() {
  const invoked = process.argv[1];
  if (!invoked) return false;
  try {
    return realpathSync(invoked) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isEntrypoint()) {
  try {
    main();
  } catch (error) {
    console.error(`[wake] startup failed: ${/** @type {Error} */ (error).message}`);
    process.exit(1);
  }
}