import { describe, expect, test } from "bun:test";
import { parentForSpawn, spawnParentParams } from "../src/rpc/spawn.ts";

describe("parentForSpawn", () => {
  test("uses HC_TERMINAL_ID as both caller and parent", () => {
    const resolved = parentForSpawn({ env: { HC_TERMINAL_ID: "t1y" } });

    expect(resolved.caller).toBe("t1y");
    expect(resolved.parent).toBe("t1y");
    expect(resolved.noParent).toBe(false);
    expect(resolved.source).toBe("env");
    expect(resolved.warnings).toEqual([]);
  });

  test("an explicit parent wins over HC_TERMINAL_ID", () => {
    const resolved = parentForSpawn({ env: { HC_TERMINAL_ID: "t1y" }, parent: "t9" });

    expect(resolved.caller).toBe("t1y");
    expect(resolved.parent).toBe("t9");
    expect(resolved.source).toBe("explicit");
  });

  test("--no-parent drops the parent but keeps the caller", () => {
    const resolved = parentForSpawn({ env: { HC_TERMINAL_ID: "t1y" }, noParent: true });

    expect(resolved.caller).toBe("t1y");
    expect(resolved.parent).toBeNull();
    expect(resolved.noParent).toBe(true);
    expect(resolved.source).toBe("none");
  });

  test("--no-parent explains that it overrides --parent", () => {
    const resolved = parentForSpawn({
      env: { HC_TERMINAL_ID: "t1y" },
      parent: "t9",
      noParent: true,
    });

    expect(resolved.parent).toBeNull();
    expect(resolved.warnings).toHaveLength(1);
    expect(resolved.warnings[0]).toContain("t9");
  });

  test("does not invent a parent outside an hc terminal", () => {
    const resolved = parentForSpawn({ env: {} });

    expect(resolved.caller).toBeNull();
    expect(resolved.parent).toBeNull();
    expect(resolved.noParent).toBe(false);
    expect(resolved.source).toBe("none");
  });

  test("ignores blank addresses", () => {
    const resolved = parentForSpawn({ env: { HC_TERMINAL_ID: "  " }, parent: "   " });

    expect(resolved.caller).toBeNull();
    expect(resolved.parent).toBeNull();
  });

  test("trims the address it sends", () => {
    const resolved = parentForSpawn({ env: { HC_TERMINAL_ID: " t1y\n" } });

    expect(resolved.parent).toBe("t1y");
  });
});

describe("spawnParentParams", () => {
  test("sends the parent that equals HC_TERMINAL_ID", () => {
    const env = { HC_TERMINAL_ID: "t1y" };
    const params = spawnParentParams({ env });

    expect(params.parent).toBe(env.HC_TERMINAL_ID);
    expect(params.caller).toBe(env.HC_TERMINAL_ID);
    expect(params).not.toHaveProperty("no_parent");
  });

  test("omits parent keys when nothing resolves", () => {
    const params = spawnParentParams({ env: {} });

    expect(params).not.toHaveProperty("parent");
    expect(params).not.toHaveProperty("caller");
    expect(params).not.toHaveProperty("no_parent");
  });

  test("sends no_parent instead of parent", () => {
    const params = spawnParentParams({ env: { HC_TERMINAL_ID: "t1y" }, noParent: true });

    expect(params.no_parent).toBe(true);
    expect(params.caller).toBe("t1y");
    expect(params).not.toHaveProperty("parent");
  });

  test("sends an explicit parent verbatim", () => {
    const params = spawnParentParams({ env: { HC_TERMINAL_ID: "t1y" }, parent: "t9" });

    expect(params.parent).toBe("t9");
    expect(params.caller).toBe("t1y");
  });

  test("reads process.env when no env is supplied", () => {
    const previous = process.env.HC_TERMINAL_ID;
    process.env.HC_TERMINAL_ID = "t1y";
    try {
      expect(spawnParentParams().parent).toBe("t1y");
    } finally {
      if (previous === undefined) delete process.env.HC_TERMINAL_ID;
      else process.env.HC_TERMINAL_ID = previous;
    }
  });
});
