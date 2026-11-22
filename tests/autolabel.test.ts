import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  animalFromSessionId,
  applyPlan,
  applyRevert,
  cleanTitle,
  collapseJcodeCoded,
  describeRevert,
  extractResumeSessionId,
  finalizeName,
  gateReason,
  mergedLabels,
  planAutolabel,
  planRevert,
  readAudit,
  readCustomTitles,
  truncateName,
  type AuditEntry,
  type AutolabelTerminal,
  type Candidate,
  type RevertCandidate,
} from "../src/cli/autolabel.ts";
import { startSocketServer, type FakeServer } from "./helpers.ts";

const cli = join(import.meta.dir, "..", "src", "cli", "index.ts");

/* --------------------------------------------------------------- parsing */

describe("extractResumeSessionId", () => {
  test("reads the session after --resume in a realistic harness argv", () => {
    const argv = ["C:\\Users\\koosh\\w6-install\\bin\\kcode.exe", "--resume", "session_cat_1794285005232_6b5ed72c0dd8174f"];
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
  // The examples below are copied verbatim from the live fleet listing.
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

  test("collapses a whole executable path to its basename", () => {
    expect(cleanTitle("C:\\Program Files\\PowerShell\\7\\pwsh.exe")).toBe("pwsh");
  });

  test("does not collapse a sentence that merely contains a path", () => {
    // The old `\\`-anywhere rule turned this into the mid-word label `sc`.
    expect(cleanTitle("You are the ASSET SCOUT. Read E:\\koosh\\Agents\\sc")).toBe(
      "You are the ASSET SCOUT. Read E:\\koosh\\Agents\\sc",
    );
  });

  test("leaves a jcode-coded title alone; finalization collapses it later", () => {
    expect(cleanTitle("jcode:c:citadel/scorpion")).toBe("jcode:c:citadel/scorpion");
    expect(finalizeName("jcode:c:citadel/scorpion")).toBe("citadel/scorpion");
  });
});

/* ------------------------------------------------------------ gate names */

describe("gateReason", () => {
  const generic = [
    "pwsh",
    "powershell",
    "cmd",
    "bash",
    "sh",
    "shell",
    "jcode",
    "jcode:client",
    "kcode",
    "node",
    "python",
    "agent",
    "client",
    "terminal",
    "sc",
    "report",
    "diagnose",
    "build",
  ];

  for (const token of generic) {
    test(`rejects generic proposal ${JSON.stringify(token)}`, () => {
      expect(gateReason(token)).toBe(`generic:${token}`);
      expect(gateReason(token.toUpperCase())).toBe(`generic:${token}`);
    });
  }

  test("rejects short, numeric and letterless proposals", () => {
    expect(gateReason("ab")).toBe("too-short");
    expect(gateReason("12345")).toBe("numeric");
    expect(gateReason("7")).toBe("numeric");
    expect(gateReason("..")).toBe("too-short");
    expect(gateReason("__")).toBe("too-short");
  });

  test("accepts a real name, even one that starts with a generic word", () => {
    expect(gateReason("kimaki")).toBeNull();
    expect(gateReason("jcode Panda")).toBeNull();
    expect(gateReason("delivery")).toBeNull();
    expect(gateReason("t-rex")).toBeNull();
  });

  test("an .exe suffix does not smuggle a generic token through", () => {
    expect(gateReason("pwsh.exe")).toBe("generic:pwsh");
  });
});

describe("finalizeName", () => {
  test("collapses jcode:c:<x> to <x>, including repeated prefixes", () => {
    expect(collapseJcodeCoded("jcode:c:cat")).toBe("cat");
    expect(collapseJcodeCoded("jcode:c:jcode:c:t-rex")).toBe("t-rex");
    expect(finalizeName("jcode:c:temple/microbe")).toBe("temple/microbe");
  });

  test("strips emoji and the trailing metric tail", () => {
    expect(finalizeName("🌐 blocker clearance · +2462 -160 · work ~1m51s")).toBe("blocker clearance");
    expect(finalizeName("🌐 delivery · work ~54s")).toBe("delivery");
  });

  test("truncates to 26 chars at a word boundary, never mid-word", () => {
    expect(finalizeName("Absorb the remaining giant snapshot repos into P")).toBe("Absorb the remaining giant");
    expect(finalizeName("Three live problems on this host, all debugging")).toBe("Three live problems on");
    for (const input of [
      "Three live problems on this host, all debugging",
      "Absorb the remaining giant snapshot repos into P",
      "update our jcode herdr brdige and reinstall on d",
    ]) {
      const out = truncateName(input);
      expect(out.length).toBeLessThanOrEqual(26);
      // A cut may only land on a separator, never inside the next word.
      if (out.length < input.length) expect(/[\s,.:;·]/.test(input[out.length]!)).toBe(true);
    }
  });

  test("drops trailing punctuation after truncation", () => {
    expect(finalizeName("nightly assembly...")).toBe("nightly assembly");
    expect(finalizeName("🌐 blocker clearance: · +2462 -160")).toBe("blocker clearance");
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
  test("prefers custom_title, then animal, then a gated title", () => {
    const titles = new Map([["session_deer_1_abc", "kimaki"]]);
    const plan = planAutolabel(
      [
        terminal({ address: "t1", title: "🌐 other · +1 -0" }),
        terminal({
          address: "t2",
          foreground: { argv: ["kcode.exe", "--resume", "session_calf_2_def"] },
          title: "🌐 calf-work · last ~1m",
        }),
        terminal({ address: "t3", foreground: { argv: [] }, title: "🌐 delivery · work ~54s" }),
      ],
      { customTitles: titles },
    );
    expect(plan.candidates.map((c) => [c.proposedName, c.source])).toEqual([
      ["kimaki", "custom_title"],
      ["calf · Sloppa", "animal"],
      ["delivery", "title"],
    ]);
    expect(plan.summary.wouldLabel).toBe(3);
  });

  test("the session animal beats a perfectly good title", () => {
    const plan = planAutolabel([terminal({ address: "t1", title: "🌐 Host and storage" })]);
    expect(plan.candidates[0]!.proposedName).toBe("deer · Sloppa");
    expect(plan.candidates[0]!.source).toBe("animal");
  });

  test("a generic custom_title falls through to the animal", () => {
    const titles = new Map([["session_deer_1_abc", "jcode:client"]]);
    const plan = planAutolabel([terminal({ address: "t1" })], { customTitles: titles });
    expect(plan.candidates[0]!.proposedName).toBe("deer · Sloppa");
    expect(plan.candidates[0]!.source).toBe("animal");
  });

  test("leaves a generic title unnamed instead of writing junk", () => {
    const plan = planAutolabel([
      terminal({ address: "t1", foreground: { argv: [] }, title: "jcode:client" }),
      terminal({ address: "t2", foreground: { argv: [] }, title: "🌐 . · +9 -1" }),
      terminal({ address: "t3", foreground: { argv: [] }, title: "C:\\Program Files\\PowerShell\\7\\pwsh.exe" }),
    ]);
    expect(plan.candidates.map((c) => [c.proposedName, c.action])).toEqual([
      [null, "no-name"],
      [null, "no-name"],
      [null, "no-name"],
    ]);
  });

  test("keeps an existing name even when the terminal has no proposal", () => {
    const plan = planAutolabel([
      terminal({ address: "t1", labels: { name: "fabric", where: "x" }, foreground: { argv: [] }, title: "jcode:client" }),
    ]);
    expect(plan.candidates[0]!.action).toBe("skip-existing-name");
    expect(plan.candidates[0]!.currentName).toBe("fabric");
    expect(plan.summary.skippedExisting).toBe(1);
    expect(plan.summary.noName).toBe(0);
  });

  test("never overwrites an existing name unless forced", () => {
    const existing = [{ address: "t1", labels: { name: "mcpfinder", where: "x" }, title: "🌐 new name" }];
    const quiet = planAutolabel(existing, {});
    expect(quiet.candidates[0]!.action).toBe("skip-existing-name");
    expect(quiet.candidates[0]!.currentName).toBe("mcpfinder");

    const forced = planAutolabel(existing, { force: true });
    expect(forced.candidates[0]!.action).toBe("label");
    expect(forced.candidates[0]!.currentName).toBe("mcpfinder");
  });

  test("honours --only for writes but still sees other names as taken", () => {
    const plan = planAutolabel(
      [
        terminal({ address: "t1", labels: { name: "deer" }, foreground: { argv: [] } }),
        terminal({ address: "t2", labels: { where: "y" }, foreground: { argv: ["kcode", "--resume", "session_deer_2_b"] } }),
      ],
      { only: "t2" },
    );
    expect(plan.candidates.map((c) => c.address)).toEqual(["t2"]);
    expect(plan.candidates[0]!.proposedName).toBe("deer · t2");
  });

  test("is idempotent: a satisfied candidate is `unchanged` and would write nothing", () => {
    const session = "session_deer_1_abc";
    const applied = terminal({
      address: "t1",
      labels: { name: "deer", session, where: "x" },
      title: "🌐 deer · last ~1m",
    });
    const plan = planAutolabel([applied], { customTitles: new Map([[session, "deer"]]) });
    expect(plan.candidates[0]!.action).toBe("unchanged");
    expect(plan.summary.wouldLabel).toBe(0);
  });

  test("dedupes a shared name by appending each address", () => {
    const plan = planAutolabel([
      terminal({ address: "t1", foreground: { argv: ["kcode", "--resume", "session_cat_1_a"] } }),
      terminal({ address: "t2", foreground: { argv: ["kcode", "--resume", "session_cat_2_b"] } }),
    ]);
    expect(plan.candidates.map((c) => c.proposedName)).toEqual([
      "cat · Sloppa · t1",
      "cat · Sloppa · t2",
    ]);
  });

  test("a rerun after dedupe is unchanged", () => {
    const after = [
      terminal({
        address: "t1",
        labels: { name: "cat · Sloppa · t1", session: "session_cat_1_a" },
        foreground: { argv: ["kcode", "--resume", "session_cat_1_a"] },
      }),
      terminal({
        address: "t2",
        labels: { name: "cat · Sloppa · t2", session: "session_cat_2_b" },
        foreground: { argv: ["kcode", "--resume", "session_cat_2_b"] },
      }),
    ];
    const plan = planAutolabel(after);
    expect(plan.candidates.map((c) => c.action)).toEqual(["unchanged", "unchanged"]);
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

/* ----------------------------------------------------------------- revert */

function audit(overrides: Partial<AuditEntry> & { address: string; to: string }): AuditEntry {
  return {
    ts: new Date().toISOString(),
    session: null,
    from: null,
    source: "animal",
    labels: {},
    ok: true,
    ...overrides,
  };
}

const revertCandidate = (overrides: Partial<RevertCandidate> = {}): RevertCandidate => ({
  address: "t1",
  session: null,
  currentName: "deer",
  recordedName: "deer",
  labels: { name: "" },
  action: "revert",
  ...overrides,
});

describe("planRevert", () => {
  test("reverts only names still carrying the audited value", () => {
    const plan = planRevert(
      [
        terminal({ address: "t1", labels: { name: "deer", where: "x" } }),
        terminal({ address: "t2", labels: { name: "renamed-by-hand", where: "x" } }),
        terminal({ address: "t3", labels: { name: "untouched", where: "x" } }),
      ],
      [audit({ address: "t1", to: "deer" }), audit({ address: "t2", to: "microbe" })],
    );
    expect(plan.map((c) => [c.address, c.action])).toEqual([
      ["t1", "revert"],
      ["t2", "skip-renamed"],
      ["t3", "skip-no-audit"],
    ]);
    expect(plan[0]!.labels).toEqual({ name: "", where: "x" });
  });

  test("the latest successful record per address wins", () => {
    const plan = planRevert(
      [terminal({ address: "t1", labels: { name: "new", where: "x" } })],
      [
        audit({ address: "t1", from: null, to: "old" }),
        audit({ address: "t1", from: "old", to: "new" }),
        audit({ address: "t1", from: "new", to: "failed", ok: false }),
      ],
    );
    expect(plan[0]!.recordedName).toBe("new");
    expect(plan[0]!.action).toBe("revert");
  });

  test("a terminal already reverted is no longer autolabel-owned", () => {
    const plan = planRevert(
      [terminal({ address: "t1", labels: { where: "x" } })],
      [audit({ address: "t1", to: "deer" }), audit({ address: "t1", to: "", kind: "revert" })],
    );
    expect(plan[0]!.action).toBe("skip-no-audit");
  });

  test("--only scopes the revert and leaves other names alone", () => {
    const plan = planRevert(
      [
        terminal({ address: "t1", labels: { name: "deer", where: "x" } }),
        terminal({ address: "t2", labels: { name: "microbe", where: "x" } }),
      ],
      [audit({ address: "t1", to: "deer" }), audit({ address: "t2", to: "microbe" })],
      { only: "t1" },
    );
    expect(plan.map((c) => c.address)).toEqual(["t1"]);
  });

  test("an absent name with a prior audit is `skip-missing`", () => {
    const plan = planRevert([terminal({ address: "t1", labels: { where: "x" } })], [audit({ address: "t1", to: "deer" })]);
    expect(plan[0]!.action).toBe("skip-missing");
  });

  test("describes a revert and a skip", () => {
    expect(describeRevert(revertCandidate())).toContain("deer");
    expect(describeRevert(revertCandidate({ action: "skip-renamed", reason: "name-changed-since:x" }))).toContain(
      "name-changed-since:x",
    );
  });
});

describe("applyRevert", () => {
  test("clears name with an empty value and keeps every other label", async () => {
    const calls: Record<string, string>[] = [];
    const plan = planRevert(
      [terminal({ address: "t1", labels: { name: "deer", where: "x" } })],
      [audit({ address: "t1", to: "deer" })],
    );
    const outcomes = await applyRevert(plan, async (_address, labels) => {
      calls.push(labels);
    });
    expect(outcomes.map((o) => o.ok)).toEqual([true]);
    expect(calls[0]).toEqual({ name: "", where: "x" });
  });

  test("a second revert after success is a no-op", async () => {
    const after = [audit({ address: "t1", to: "deer" }), audit({ address: "t1", to: "", kind: "revert" })];
    const plan = planRevert([terminal({ address: "t1", labels: { where: "x" } })], after);
    const outcomes = await applyRevert(plan, async () => {
      throw new Error("must not be called");
    });
    expect(outcomes).toEqual([]);
  });
});

describe("readAudit", () => {
  test("a missing log is empty", () => {
    expect(readAudit(join(mkdtempSync(join(tmpdir(), "hx-audit-")), "none.jsonl"))).toEqual([]);
  });
});

/* ----------------------------------------------------------------- sqlite */

describe("readCustomTitles", () => {
  test("degrades to an empty map when the DB is absent", () => {
    const missing = join(mkdtempSync(join(tmpdir(), "hx-autolabel-")), "nope.sqlite3");
    expect(readCustomTitles(["session_deer_1_abc"], { dbPath: missing }).size).toBe(0);
  }, 20_000);

  test("does not spawn python for an empty id list", () => {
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
        expect(report.candidates.map((c: any) => c.proposedName)).toEqual(["deer · Sloppa", "microbe"]);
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
          name: "deer · Sloppa",
          session: "session_deer_1_abc",
        });
        expect(fleet.calls[1]!.labels.name).toBe("microbe");

        const auditLines = readFileSync(join(stateDir, "autolabel.jsonl"), "utf8").trim().split("\n");
        expect(auditLines).toHaveLength(2);
        expect(JSON.parse(auditLines[0]!).address).toBe("t1");

        // Idempotent: the names and session labels are already in place.
        const second = await runCli(["fleet", "autolabel", "--apply", "--json"], env);
        expect(second.code).toBe(0);
        expect(fleet.calls).toHaveLength(2);
        expect(JSON.parse(second.stdout).applied).toEqual([]);

        // Revert removes only the names autolabel wrote, and is idempotent.
        const reverted = await runCli(["fleet", "autolabel", "--revert", "--json"], env);
        expect(reverted.code).toBe(0);
        expect(JSON.parse(reverted.stdout).summary.wouldRevert).toBe(2);
        expect(fleet.calls).toHaveLength(4);
        expect(fleet.calls[2]!.labels.name).toBe("");
        expect(fleet.calls[2]!.labels.where).toBe("Projects / Sloppa");

        const again = await runCli(["fleet", "autolabel", "--revert", "--json"], env);
        expect(again.code).toBe(0);
        expect(fleet.calls).toHaveLength(4);
        expect(JSON.parse(again.stdout).reverted).toEqual([]);
      } finally {
        await fleet.server.close();
      }
    },
    30_000,
  );
});

/* -------------------------------------------------------- if-missing mode */

describe("planAutolabel --if-missing", () => {
  test("never overwrites an existing name, even when force is also set", () => {
    const existing = [
      terminal({ address: "t1", labels: { name: "human-name", where: "x" }, title: "🌐 other" }),
      terminal({ address: "t2", labels: { where: "y" }, title: "🌐 delivery" }),
    ];
    const plan = planAutolabel(existing, { ifMissing: true, force: true });
    expect(plan.candidates.map((c) => [c.address, c.action])).toEqual([
      ["t1", "skip-existing-name"],
      ["t2", "label"],
    ]);
    expect(plan.summary).toEqual({
      terminals: 2,
      wouldLabel: 1,
      skippedExisting: 1,
      unchanged: 0,
      noName: 0,
    });
  });
});

interface IfMissingFleet {
  server: FakeServer;
  calls: { terminal: string; labels: Record<string, string> }[];
  getReads: string[];
  /** address -> a `name` that appears only on re-read, simulating a race. */
  nameOnGet: Map<string, string>;
  terminals: AutolabelTerminal[];
}

async function ifMissingFleet(): Promise<IfMissingFleet> {
  const fleet: IfMissingFleet = {
    calls: [],
    getReads: [],
    nameOnGet: new Map(),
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
        title: "🌐 what the human called it",
        labels: { name: "human-name", where: "Projects / Sloppa" },
        foreground: { argv: ["kcode.exe", "--resume", "session_microbe_2_def"] },
      },
      {
        address: "t3",
        name: null,
        title: "🌐 delivery · work ~54s",
        labels: {},
        foreground: { argv: [] },
      },
    ],
    server: undefined as unknown as FakeServer,
  };
  fleet.server = await startSocketServer((request: any) => {
    const method = String(request?.method ?? "");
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
          methods: ["hello", "server.status", "terminal.list", "terminal.get", "terminal.label"],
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
    if (method === "terminal.get") {
      const target = String(request.params?.terminal);
      fleet.getReads.push(target);
      const found = fleet.terminals.find((t) => t.address === target);
      if (!found) {
        return { jsonrpc: "2.0", id: request.id, error: { code: -32000, message: "not found", data: { kind: "not_found" } } };
      }
      const raced = fleet.nameOnGet.get(target);
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: raced ? { ...found, labels: { ...(found.labels ?? {}), name: raced } } : found,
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

describe("hx fleet autolabel --if-missing (fake hc)", () => {
  test(
    "names only unnamed terminals, never the human-named one, and a second run writes nothing",
    async () => {
      const fleet = await ifMissingFleet();
      const stateDir = mkdtempSync(join(tmpdir(), "hx-ifmissing-state-"));
      const env = {
        HC_TERMINAL_SOCKET: fleet.server.path,
        HX_SESSION_DB: join(stateDir, "absent.sqlite3"),
        HX_AUTOLABEL_STATE_DIR: stateDir,
      };
      try {
        const dry = await runCli(["fleet", "autolabel", "--if-missing", "--dry-run", "--json"], env);
        expect(dry.code).toBe(0);
        const dryReport = JSON.parse(dry.stdout);
        expect(dryReport.ifMissing).toBe(true);
        expect(dryReport.summary).toEqual({
          terminals: 3,
          wouldLabel: 2,
          skippedExisting: 1,
          unchanged: 0,
          noName: 0,
        });
        expect(fleet.calls).toHaveLength(0);

        const first = await runCli(["fleet", "autolabel", "--if-missing", "--apply", "--json"], env);
        expect(first.code).toBe(0);
        const firstReport = JSON.parse(first.stdout);
        // Zero label calls for the terminal that already had a name.
        expect(fleet.calls.map((call) => call.terminal).sort()).toEqual(["t1", "t3"]);
        expect(fleet.calls.some((call) => call.terminal === "t2")).toBe(false);
        expect(firstReport.applied.map((a: any) => a.address).sort()).toEqual(["t1", "t3"]);
        expect(firstReport.applied.map((a: any) => a.name).sort()).toEqual(["deer · Sloppa", "delivery"]);
        expect(fleet.getReads.sort()).toEqual(["t1", "t3"]);

        const second = await runCli(["fleet", "autolabel", "--if-missing", "--apply", "--json"], env);
        expect(second.code).toBe(0);
        const secondReport = JSON.parse(second.stdout);
        expect(secondReport.summary.wouldLabel).toBe(0);
        expect(secondReport.applied).toEqual([]);
        expect(fleet.calls).toHaveLength(2);
      } finally {
        await fleet.server.close();
      }
    },
    30_000,
  );

  test(
    "a name that appears after the listing is left alone by the pre-write re-check",
    async () => {
      const fleet = await ifMissingFleet();
      const stateDir = mkdtempSync(join(tmpdir(), "hx-ifmissing-race-"));
      fleet.nameOnGet.set("t1", "named-meanwhile");
      try {
        const result = await runCli(["fleet", "autolabel", "--if-missing", "--apply", "--json"], {
          HC_TERMINAL_SOCKET: fleet.server.path,
          HX_SESSION_DB: join(stateDir, "absent.sqlite3"),
          HX_AUTOLABEL_STATE_DIR: stateDir,
        });
        expect(result.code).toBe(0);
        const report = JSON.parse(result.stdout);
        expect(fleet.calls.map((call) => call.terminal)).toEqual(["t3"]);
        expect(report.skippedRace).toEqual(["t1"]);
        expect(report.applied.map((a: any) => a.address)).toEqual(["t3"]);
      } finally {
        await fleet.server.close();
      }
    },
    30_000,
  );

  test(
    "--if-missing rejects --force and issues no calls",
    async () => {
      const fleet = await ifMissingFleet();
      try {
        const result = await runCli(["fleet", "autolabel", "--if-missing", "--force", "--apply"], {
          HC_TERMINAL_SOCKET: fleet.server.path,
        });
        expect(result.code).toBe(2);
        expect(result.stderr).toContain("--if-missing never overwrites");
        expect(fleet.calls).toHaveLength(0);
      } finally {
        await fleet.server.close();
      }
    },
    30_000,
  );
});
