import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { isStrictTransportFailure } from "../src/rpc/self.ts";

const cli = join(import.meta.dir, "..", "src", "cli", "index.ts");

function cleanEnv(overrides: Record<string, string | undefined>): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === "string") env[key] = value;
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
  return env;
}

async function run(args: string[], overrides: Record<string, string | undefined> = {}) {
  const proc = Bun.spawn([process.execPath, cli, ...args], {
    env: cleanEnv(overrides),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  const code = await proc.exited;
  return { code, stdout, stderr };
}

/**
 * Each case starts a fresh `bun <cli>`; a cold start on Windows plus a busy
 * host can exceed bun's 5 s default, which made this suite flaky. The work
 * itself is sub-second, so the budget is generous rather than tight.
 */
const SPAWN_TIMEOUT_MS = 30_000;

describe("hx doctor --json", () => {
  test(
    "exits 0 with valid JSON in degraded mode",
    async () => {
      const result = await run(["doctor", "--json"], { HX_OFFLINE: "1" });

      expect(result.code).toBe(0);
      const report = JSON.parse(result.stdout);
      expect(report.ok).toBe(false);
      expect(report.degraded).toBe(true);
      expect(report.transport).toBeNull();
      expect(report.server).toBeNull();
      expect(typeof report.cwd).toBe("string");
      expect(report.checks).toHaveLength(7);
      expect(report.checks.map((check: { name: string }) => check.name)).toEqual([
        "harness",
        "hc-binary",
        "transport",
        "server",
        "self",
        "session",
        "cwd",
      ]);
      expect(report.checksSummary).toMatch(/^\d\/7 checks passed$/);
      // The degraded reason must explain itself rather than being empty.
      expect(report.degradedReason).toContain("offline");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "the human output still exits 0 when hc is unreachable",
    async () => {
      const result = await run(["doctor"], { HX_OFFLINE: "1" });
      expect(result.code).toBe(0);
      expect(result.stdout).toContain("DEGRADED");
      expect(result.stdout).toContain("FAIL  transport");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "reports valid JSON against the real machine",
    async () => {
      const result = await run(["doctor", "--json"], { HX_OFFLINE: undefined });
      expect(result.code).toBe(0);
      const report = JSON.parse(result.stdout);
      expect(typeof report.ok).toBe("boolean");
      expect(Array.isArray(report.checks)).toBe(true);
      expect(report.checks).toHaveLength(7);
      expect(typeof report.harness.detected).toBe("object");
      expect(report.self.hcTerminalId).toBe(process.env.HC_TERMINAL_ID ?? null);
    },
    SPAWN_TIMEOUT_MS,
  );
});

describe("doctor strict transport rule", () => {
  test("fails only when a terminal is claimed but no transport answers", () => {
    expect(
      isStrictTransportFailure({ offline: false, hcTerminalId: "t1y", hasDescriptor: false }),
    ).toBe(true);
    expect(
      isStrictTransportFailure({ offline: false, hcTerminalId: "t1y", hasDescriptor: true }),
    ).toBe(false);
    expect(
      isStrictTransportFailure({ offline: false, hcTerminalId: null, hasDescriptor: false }),
    ).toBe(false);
    // HX_OFFLINE is deliberate, so it must never be a hard failure.
    expect(
      isStrictTransportFailure({ offline: true, hcTerminalId: "t1y", hasDescriptor: false }),
    ).toBe(false);
  });
});

describe("hx argument handling", () => {
  test(
    "rejects invalid JSON params with a usage exit code",
    async () => {
      const result = await run(["rpc", "server.status", "{not json"], { HX_OFFLINE: "1" });
      expect(result.code).toBe(2);
      expect(result.stderr).toContain("invalid JSON");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "an unknown command is a usage error",
    async () => {
      const result = await run(["frobnicate"], { HX_OFFLINE: "1" });
      expect(result.code).toBe(2);
      expect(result.stderr).toContain("unknown command");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "--version prints the version and exits 0 without a command",
    async () => {
      const result = await run(["--version"], { HX_OFFLINE: "1" });
      expect(result.code).toBe(0);
      expect(result.stdout.trim()).toMatch(/^hx \d+\.\d+\.\d+$/);
      expect(result.stderr).toBe("");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "--help exits 0 and lists the commands",
    async () => {
      const result = await run(["--help"], { HX_OFFLINE: "1" });
      expect(result.code).toBe(0);
      expect(result.stdout).toContain("hx doctor");
      expect(result.stdout).toContain("hx fleet");
      expect(result.stdout).toContain("fleet spawn");
    },
    SPAWN_TIMEOUT_MS,
  );
});

describe("hx fleet spawn/rm argument validation", () => {
  // Usage errors are decided before any transport is touched, so these stay
  // offline-safe and never spawn a real terminal.
  test(
    "spawn with no program is a usage error",
    async () => {
      const result = await run(["fleet", "spawn", "--name", "x"], { HX_OFFLINE: "1" });
      expect(result.code).toBe(2);
      expect(result.stderr).toContain("fleet spawn");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "rm with no terminal is a usage error",
    async () => {
      const result = await run(["fleet", "rm"], { HX_OFFLINE: "1" });
      expect(result.code).toBe(2);
      expect(result.stderr).toContain("fleet rm");
    },
    SPAWN_TIMEOUT_MS,
  );

  test(
    "fleet help exits 0 and names the new verbs",
    async () => {
      const result = await run(["fleet", "help"], { HX_OFFLINE: "1" });
      expect(result.code).toBe(0);
      expect(result.stdout).toContain("spawn");
      expect(result.stdout).toContain("|rm ");
    },
    SPAWN_TIMEOUT_MS,
  );
});
