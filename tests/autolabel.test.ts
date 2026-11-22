import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  animalFromSessionId,
  applyPlan,
  cleanTitle,
  extractResumeSessionId,
  mergedLabels,
  planAutolabel,
  readCustomTitles,
  type AutolabelTerminal,
  type Candidate,
} from "../src/cli/autolabel.ts";
import { startSocketServer, type FakeServer } from "./helpers.ts";

const cli = join(import.meta.dir, "..", "src", "cli", "index.ts");

/* --------------------------------------------------------------- parsing */

describe("extractResumeSessionId", () => {
  test("reads the session after --resume in a realistic harness argv", () => {
    const argv = [
      "C:\\Users\\koosh\\w6-install\\bin\\kcode.exe",
      "--resume",
      "session_cat_1794285005232_6b5ed72c0dd8174f",
    ];
    expect(extractResumeSessionId(argv)).toBe("session_cat_1794285005232_6b5ed72c0dd8174f");
  });

  test("accepts --resume=<id> and ids with hyphens", () => {
    expect(extractResumeSessionId(["kcode", "--resume=session_t-rex_1794679907446_dd2b10077f4a50fe"])).toBe(
      "session_t-rex_1794679907446_dd2b10077f4a50fe",
    );
  });

  test("ignores a --resume with no id or a following flag", () => {
    expect(extractResumeSessionId(["kcode", "--resume"])).toBeNull();
    expect(extractResumeSessionId(["kcode", "--resume", "--verbose"])).toBeNull();
    expect(extractResumeSessionId([])).toBeNull();
    expect(extractResumeSessionId(null)).toBeNull();
  });

  test("does not invent an id from an unrelated argv", () => {
    expect(extractResumeSessionId(["pwsh.exe", "-NoExit", "-Command", "echo session_not_this"])).toBeNull();
  });
});

describe("animalFromSessionId", () => {
  test("takes the animal segment, including hyphens", () => {
    expect(animalFromSessionId("session_cat_1794285005232_6b5ed72c0dd8174f")).toBe("cat");
    expect(animalFromSessionId("session_t-rex_1794679907446_dd2b10077f4a50fe")).toBe("t-rex");
  });

  test("refuses numeric or absent segments", () => {
    expect(animalFromSessionId("session_1794285005232_x")).toBeNull();
    expect(animalFromSessionId(null)).toBeNull();
  });
});

/* -------------------------------------------------------------- cleaning */

describe("cleanTitle", () => {
  // The six examples below are copied verbatim from the live fleet listing.
  test("strips a globe glyph and the trailing diff/last metrics", () => {
    expect(cleanTitle("🌐 Resume the interrupted mission now that the jcod… · +897 -50 · last ~22s")).toBe(
      "Resume the interrupted mission now that the jcod",
    );
  });

  test("keeps a short custom name and drops `last`", () => {
    expect(cleanTitle("🌐 kimaki · last ~6m35s")).toBe("kimaki");
  });

  test("keeps a multi-word name", () => {
    expect(cleanTitle("🌐 Host and storage · last ~13m51s")).toBe("Host and storage");
  });

  test("drops a `work` metric segment", () => {
    expect(cleanTitle("🌐 blocker clearance · +2462 -160 · work ~1m51s")).toBe("blocker clearance");
  });

  test("rejects a title that is only a glyph and a dot", () => {
    expect(cleanTitle("🌐 . · +2633 -290 · work ~1m52s")).toBeNull();
  });

  test("collapses an executable path to its basename", () => {
    expect(cleanTitle("C:\\Program Files\\PowerShell\\7\\pwsh.exe")).toBe("pwsh");
  });

  test("leaves a jcode-coded title alone", () => {
    expect(cleanTitle("jcode:c:citadel/scorpion")).toBe("jcode:c:citadel/scorpion");
  });
});

/* ------------------------------------------------------------------ plan */

function terminal(overrides: Partial<AutolabelTerminal> & { address: string }): AutolabelTerminal {
  return {
    labels: { where: "Projects / Sloppa", "herdr.tab": "tab1" },
    foreground: { argv: ["kcode.exe", "--resume", "session_deer_1_abc"] },
    ...overrides,
  };
}

describe("planAutolabel", () => {
  test("prefers custom_title, then cleaned title, then animal", () => {
    const titles = new Map([["session_deer_1_abc", "kimaki"]]);
    const plan = planAutolabel(
      [
        terminal({ address: "t1", title: "🌐 other · +1 -0" }),
        terminal({
          address: "t2",
          foreground: { argv: ["kcode.exe", "--resume", "session_calf_2_def"] },
          title: "🌐 calf-work · last ~1m",
        }),
        terminal({
          address: "t3",
          foreground: { argv: ["kcode.exe", "--resume", "session_bat_3_ghi"] },
          title: "🌐 . · +9 -1",
        }),
      ],
      { customTitles: titles },
    );
    expect(plan.candidates.map((c) => [c.proposedName, c.source])).toEqual([
      ["kimaki", "custom_title"],
      ["calf-work", "title"],
      ["bat", "animal"],
    ]);
    expect(plan.summary.wouldLabel).toBe(3);
  });

  test("never overwrites an existing name unless forced", () => {
    const existing = [{ address: "t1", labels: { name: "mcpfinder", where: "x" }, title: "🌐 new name" }];
    const quiet = planAutolabel(existing, {});
    expect(quiet.candidates[0]!.action).toBe("skip-existing-name");
    expect(quiet.candidates[0]!.currentName).toBe("mcpfinder");

    const forced = planAutolabel(existing, { force: true });
    expect(forced.candidates[0]!.action).toBe("label");
    expect(forced.candidates[0]!.proposedName).toBe("new name");
  });

  test("honours --only", () => {
    const plan = planAutolabel([terminal({ address: "t1" }), terminal({ address: "t2" })], { only: "t2" });
    expect(plan.candidates.map((c) => c.address)).toEqual(["t2"]);
  });

  test("is idempotent: a satisfied candidate is `unchanged` and would write nothing", () => {
    const session = "session_deer_1_abc";
    const applied = terminal({
      address: "t1",
      name: "kimaki",
      labels: { name: "kimaki", session, where: "x" },
      title: "🌐 kimaki · last ~1m",
    });
    const plan = planAutolabel([applied], { customTitles: new Map([[session, "kimaki"]]) });
    expect(plan.candidates[0]!.action).toBe("unchanged");
    expect(plan.summary.wouldLabel).toBe(0);
  });
});

/* ----------------------------------------------------------------- apply */

const labelCandidate = (overrides: Partial<Candidate> = {}): Candidate => ({
  address: "t1",
  session: "session_deer_1_abc",
  currentName: null,
  proposedName: "kimaki",
  source: "custom_title",
  action: "label",
  ...overrides,
});

describe("applyPlan", () => {
  test("merge preserves every other label", () => {
    const t = terminal({ address: "t1" });
    const merged = mergedLabels(t, labelCandidate());
    expect(merged).toEqual({
      where: "Projects / Sloppa",
      "herdr.tab": "tab1",
      name: "kimaki",
      session: "session_deer_1_abc",
    });
  });

  test("never issues a write for non-label actions (dry run semantics)", async () => {
    const calls: string[] = [];
    const plan = {
      candidates: [
        labelCandidate({ address: "t1", action: "unchanged", currentName: "kimaki" }),
        labelCandidate({ address: "t2", action: "skip-existing-name", currentName: "keep" }),
        labelCandidate({ address: "t3", action: "no-name", proposedName: null }),
      ],
      summary: { terminals: 3, wouldLabel: 0, skippedExisting: 1, unchanged: 1, noName: 1 },
    };
    const outcomes = await applyPlan(
      plan,
      new Map([
        ["t1", terminal({ address: "t1" })],
        ["t2", terminal({ address: "t2" })],
        ["t3", terminal({ address: "t3" })],
      ]),
      async (target) => {
        calls.push(target);
      },
    );
    expect(calls).toEqual([]);
    expect(outcomes).toEqual([]);
  });

  test("records a per-terminal failure and keeps going", async () => {
    const plan = planAutolabel([
      terminal({ address: "t1", title: "🌐 first" }),
      terminal({ address: "t2", title: "🌐 second" }),
    ]);
    const outcomes = await applyPlan(
      plan,
      new Map([
        ["t1", terminal({ address: "t1" })],
        ["t2", terminal({ address: "t2" })],
      ]),
      async (target) => {
        if (target === "t1") throw new Error("name_taken");
      },
    );
    expect(outcomes.map((o) => [o.candidate.address, o.ok])).toEqual([
      ["t1", false],
      ["t2", true],
    ]);
    expect(outcomes[0]!.error).toContain("name_taken");
  });
});

/* ----------------------------------------------------------------- sqlite */

describe("readCustomTitles", () => {
  test("degrades to an empty map when the DB is absent", () => {
    const missing = join(mkdtempSync(join(tmpdir(), "hx-autolabel-")), "nope.sqlite3");
    expect(readCustomTitles(["session_deer_1_abc"], { dbPath: missing }).size).toBe(0);
  });

  test("does not spawn python for an empty id list", () => {
    // A bogus interpreter would throw if it were spawned at all.
    expect(readCustomTitles([], { pythonPath: "not-a-real-python-binary" }).size).toBe(0);
  });
});

/* ------------------------------------------------------- end-to-end (CLI) */

interface FakeFleet {
  server: FakeServer;
  methods: string[];
  calls: { terminal: string; labels: Record<string, string> }[];
  terminals: AutolabelTerminal[];
}

async function fakeFleet(): Promise<FakeFleet> {
  const fleet: FakeFleet = {
    methods: [],
    calls: [],
    terminals: [
      {
        address: "t1",
        name: null,
        title: "🌐 kimaki · last ~1m",
        labels: { where: "Projects / Sloppa" },
        foreground: { argv: ["kcode.exe", "--resume", "session_deer_1_abc"] },
      },
      {
        address: "t2",
        name: null,
        title: "🌐 Host and storage · +12 -3 · work ~2m",
        labels: {},
        foreground: { argv: ["kcode.exe", "--resume", "session_microbe_2_def"] },
      },
    ],
    server: undefined as unknown as FakeServer,
  };
  fleet.server = await startSocketServer((request: any) => {
    const method = String(request?.method ?? "");
    fleet.methods.push(method);
    if (method === "server.status") {
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: {
          core: { id: "core-test-id", name: "test-core" },
          version: "0.1.21",
          pid: 1,
          uptime_ms: 1,
          holders: [],
          live: fleet.terminals.length,
          finished: 0,
        },
      };
    }
    if (method === "hello") {
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: {
          generation: 1,
          version: "0.1.21",
          core: { id: "core-test-id", name: "test-core" },
          framed: false,
          methods: ["hello", "server.status", "terminal.list", "terminal.label"],
          features: [],
        },
      };
    }
    if (method === "terminal.list") {
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: { terminals: fleet.terminals, hidden_finished: 0, machines: [] },
      };
    }
    if (method === "terminal.label") {
      const target = String(request.params?.terminal);
      const labels = (request.params?.labels ?? {}) as Record<string, string>;
      fleet.calls.push({ terminal: target, labels });
      const found = fleet.terminals.find((t) => t.address === target);
      if (!found) {
        return { jsonrpc: "2.0", id: request.id, error: { code: -32000, message: "not found", data: { kind: "not_found" } } };
      }
      found.labels = { ...(found.labels ?? {}), ...labels };
      return { jsonrpc: "2.0", id: request.id, result: found };
    }
    return {
      jsonrpc: "2.0",
      id: request?.id,
      error: { code: -32601, message: "method not found", data: { kind: "unknown_method" } },
    };
  });
  return fleet;
}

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

async function runCli(args: string[], env: Record<string, string | undefined>) {
  const proc = Bun.spawn([process.execPath, cli, ...args], {
    env: cleanEnv(env),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  return { code: await proc.exited, stdout, stderr };
}

describe("hx fleet autolabel (fake hc)", () => {
  test(
    "dry-run proposes names and writes nothing",
    async () => {
      const fleet = await fakeFleet();
      const stateDir = mkdtempSync(join(tmpdir(), "hx-autolabel-state-"));
      try {
        const result = await runCli(["fleet", "autolabel", "--dry-run", "--json"], {
          HC_TERMINAL_SOCKET: fleet.server.path,
          HX_SESSION_DB: join(stateDir, "absent.sqlite3"),
          HX_AUTOLABEL_STATE_DIR: stateDir,
        });
        expect(result.code).toBe(0);
        const report = JSON.parse(result.stdout);
        expect(report.dryRun).toBe(true);
        expect(report.summary.wouldLabel).toBe(2);
        expect(report.candidates.map((c: any) => c.proposedName)).toEqual(["kimaki", "Host and storage"]);
        expect(fleet.methods).not.toContain("terminal.label");
        expect(fleet.calls).toHaveLength(0);
      } finally {
        await fleet.server.close();
      }
    },
    30_000,
  );

  test(
    "--apply merges labels, audits, and a second run is a no-op",
    async () => {
      const fleet = await fakeFleet();
      const stateDir = mkdtempSync(join(tmpdir(), "hx-autolabel-state-"));
      const env = {
        HC_TERMINAL_SOCKET: fleet.server.path,
        HX_SESSION_DB: join(stateDir, "absent.sqlite3"),
        HX_AUTOLABEL_STATE_DIR: stateDir,
      };
      try {
        const first = await runCli(["fleet", "autolabel", "--apply", "--json"], env);
        expect(first.code).toBe(0);
        expect(fleet.calls).toHaveLength(2);
        expect(fleet.calls[0]!.labels).toEqual({
          where: "Projects / Sloppa",
          name: "kimaki",
          session: "session_deer_1_abc",
        });
        expect(fleet.calls[1]!.labels.name).toBe("Host and storage");

        const audit = readFileSync(join(stateDir, "autolabel.jsonl"), "utf8").trim().split("\n");
        expect(audit).toHaveLength(2);
        expect(JSON.parse(audit[0]!).address).toBe("t1");

        // Idempotent: the names and session labels are already in place.
        const second = await runCli(["fleet", "autolabel", "--apply", "--json"], env);
        expect(second.code).toBe(0);
        expect(fleet.calls).toHaveLength(2);
        expect(JSON.parse(second.stdout).applied).toEqual([]);
      } finally {
        await fleet.server.close();
      }
    },
    30_000,
  );
});
