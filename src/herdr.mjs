// argv-only Herdr CLI runner. Zero dependencies.
import { spawn } from "node:child_process";

export const DEFAULT_TIMEOUT_MS = 30_000;

export function herdrBin(env = process.env) {
  const fromEnv = env.HERDR_BIN_PATH;
  return fromEnv && fromEnv.trim() ? fromEnv.trim() : "herdr";
}

// Scan a balanced {...} or [...] starting at `start`, honouring JSON strings.
function scanBalanced(text, start) {
  const open = text[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * Parse JSON from CLI output that may contain log noise before/after the value.
 * Handles a BOM, ANSI escapes, and brace-balanced extraction.
 */
export function parseJsonLoose(text) {
  if (text === null || text === undefined) throw new Error("no output to parse");
  let s = String(text).replace(/^\uFEFF/, "");
  // strip common ANSI colour sequences
  s = s.replace(/\u001b\[[0-9;]*m/g, "");
  if (!s.trim()) throw new Error("empty output");
  try {
    return JSON.parse(s);
  } catch {
    // fall through to scanning
  }
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== "{" && ch !== "[") continue;
    const candidate = scanBalanced(s, i);
    if (!candidate) continue;
    try {
      return JSON.parse(candidate);
    } catch {
      // keep scanning
    }
  }
  throw new Error("no JSON value found in output");
}

/**
 * Non-throwing wrapper around parseJsonLoose.
 * Returns {ok:true, value} or {ok:false, error}.
 */
export function safeParseJson(text) {
  try {
    return { ok: true, value: parseJsonLoose(text) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Herdr CLI often wraps payloads as {"result":{...}}. Return the payload when
 * the envelope has exactly result (+ optional id/jsonrpc) and nothing else.
 */
export function unwrapResult(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  if (!Object.prototype.hasOwnProperty.call(value, "result")) return value;
  const keys = Object.keys(value);
  const envelopeOnly = keys.every((k) => k === "result" || k === "id" || k === "jsonrpc" || k === "error");
  if (envelopeOnly && value.error) {
    const err = new Error(value.error.message || "herdr returned an error");
    err.herdrError = value.error;
    throw err;
  }
  return envelopeOnly ? value.result : value;
}

function quoteForDisplay(arg) {
  if (/^[A-Za-z0-9_./:=+@-]+$/.test(arg)) return arg;
  return JSON.stringify(arg);
}

export function formatArgv(argv) {
  return argv.map(quoteForDisplay).join(" ");
}

export class HerdrError extends Error {
  constructor(message, { argv, code, stderr, stdout } = {}) {
    super(message);
    this.name = "HerdrError";
    this.argv = argv;
    this.code = code;
    this.stderr = stderr;
    this.stdout = stdout;
  }
}

/**
 * Spawn herdr with an argv array. Never uses a shell string.
 * Resolves {stdout, stderr, code}. Rejects on timeout / spawn error.
 */
export function runHerdr(argv, options = {}) {
  const env = options.env || process.env;
  const bin = options.bin || herdrBin(env);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Array.isArray(argv) || argv.some((a) => typeof a !== "string")) {
    return Promise.reject(new Error("herdr argv must be an array of strings"));
  }
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(bin, argv, {
        cwd: options.cwd,
        env,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
        shell: /\.(cmd|bat)$/i.test(bin) ? true : false,
      });
    } catch (err) {
      reject(new HerdrError(`failed to spawn ${bin}: ${err.message}`, { argv }));
      return;
    }
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timer = timeoutMs > 0
      ? setTimeout(() => {
          if (settled) return;
          settled = true;
          try { child.kill(); } catch { /* ignore */ }
          reject(new HerdrError(`${bin} timed out after ${timeoutMs}ms`, { argv, stdout, stderr }));
        }, timeoutMs)
      : null;
    child.stdout.on("data", (d) => { stdout += d.toString(); });
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      reject(new HerdrError(`cannot run ${bin}: ${err.message}`, { argv, stderr }));
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (code !== 0) {
        const msg = (stderr || stdout || `exit ${code}`).trim().split(/\r?\n/)[0];
        reject(new HerdrError(`${bin} ${argv[0] || ""} failed (exit ${code}): ${msg}`, { argv, code, stdout, stderr }));
        return;
      }
      resolve({ stdout, stderr, code: code ?? 0 });
    });
  });
}

/** Spawn herdr, parse stdout as JSON, and unwrap a result envelope. */
export async function herdrJson(argv, options = {}) {
  const { stdout } = await runHerdr(argv, options);
  return unwrapResult(parseJsonLoose(stdout));
}

/**
 * Like herdrJson, but tolerant of commands that print nothing or plain text on
 * success (`pane send-text`, `agent start`, `pane split`). Returns null when
 * stdout holds no JSON. A JSON error envelope still throws, because that is a
 * real failure.
 */
export async function herdrJsonLoose(argv, options = {}) {
  const { stdout } = await runHerdr(argv, options);
  const parsed = safeParseJson(stdout);
  if (!parsed.ok) return null;
  return unwrapResult(parsed.value);
}
