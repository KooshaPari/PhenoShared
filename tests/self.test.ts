import { describe, expect, test } from "bun:test";
import { herdrStaleKeys, isSelfAddressable, resolveSelf } from "../src/rpc/self.ts";

describe("resolveSelf", () => {
  test("reads HC_TERMINAL_ID and HC_SCOPE", () => {
    const self = resolveSelf({
      HC_TERMINAL_ID: "t1y",
      HC_SCOPE: "0-2dd3bebe",
      JCODE_HOOK_SESSION_ID: "session_dolphin_1795231553691_5287d355e7f7c967",
      JCODE_HOOK_EVENT: "turn_start",
    });

    expect(self.hcTerminalId).toBe("t1y");
    expect(self.hcScope).toBe("0-2dd3bebe");
    expect(self.sessionId).toBe("session_dolphin_1795231553691_5287d355e7f7c967");
    expect(self.hookSessionId).toBe("session_dolphin_1795231553691_5287d355e7f7c967");
    expect(self.harness).toBe("jcode");
    expect(isSelfAddressable(self)).toBe(true);
  });

  test("prefers the hook session id over KCODE and JCODE session ids", () => {
    const self = resolveSelf({
      KCODE_SESSION_ID: "kcode-session",
      JCODE_SESSION_ID: "jcode-session",
      JCODE_HOOK_SESSION_ID: "hook-session",
    });

    expect(self.sessionId).toBe("hook-session");
    expect(self.kcodeSessionId).toBe("kcode-session");
    expect(self.jcodeSessionId).toBe("jcode-session");
  });

  test("falls back to KCODE_SESSION_ID when no hook id is present", () => {
    const self = resolveSelf({ KCODE_SESSION_ID: "kcode-session" });
    expect(self.sessionId).toBe("kcode-session");
    expect(self.harness).toBe("kcode");
  });

  test("reports HC_TERMINAL_SOCKET and HC_SOCKET precedence", () => {
    expect(
      resolveSelf({ HC_TERMINAL_SOCKET: "\\\\.\\pipe\\a.sock", HC_SOCKET: "\\\\.\\pipe\\b.sock" }).socket,
    ).toBe("\\\\.\\pipe\\a.sock");
    expect(resolveSelf({ HC_SOCKET: "/tmp/hc.sock" }).socket).toBe("/tmp/hc.sock");
  });

  test("stale HERDR_* only: no terminal, no guessed harness, explicit warning", () => {
    const self = resolveSelf({
      HERDR_SOCKET_PATH: "C:\\Users\\koosh\\AppData\\Roaming\\herdr\\herdr.sock",
      HERDR_PANE_ID: "pane-7",
      HERDR_ENV: "1",
    });

    expect(self.hcTerminalId).toBeNull();
    expect(self.sessionId).toBeNull();
    expect(self.harness).toBe("unknown");
    expect(self.staleHerdr).toEqual(["HERDR_ENV", "HERDR_PANE_ID", "HERDR_SOCKET_PATH"]);
    expect(self.warnings.some((warning) => warning.includes("stale HERDR_*"))).toBe(true);
    expect(self.warnings.some((warning) => warning.includes("HC_TERMINAL_ID is not set"))).toBe(true);
    expect(isSelfAddressable(self)).toBe(false);
  });

  test("stale HERDR_* alongside a real hc identity is still called out", () => {
    const self = resolveSelf({
      HC_TERMINAL_ID: "t1y",
      HC_TERMINAL_SOCKET: "\\\\.\\pipe\\herdr-core-koosh-default.sock",
      HERDR_SOCKET_PATH: "C:\\stale\\herdr.sock",
      JCODE_HOOK_SESSION_ID: "session_x",
    });

    expect(self.hcTerminalId).toBe("t1y");
    expect(self.staleHerdr).toEqual(["HERDR_SOCKET_PATH"]);
    expect(self.warnings).toHaveLength(1);
    expect(self.warnings[0]).toContain("HERDR_SOCKET_PATH");
  });

  test("blank values are treated as unset", () => {
    const self = resolveSelf({ HC_TERMINAL_ID: "   ", HC_SCOPE: "", JCODE_HOOK_SESSION_ID: "  " });
    expect(self.hcTerminalId).toBeNull();
    expect(self.hcScope).toBeNull();
    expect(self.sessionId).toBeNull();
  });

  test("herdrStaleKeys ignores empty HERDR_* values", () => {
    expect(herdrStaleKeys({ HERDR_ENV: "", HERDR_PANE_ID: "p" })).toEqual(["HERDR_PANE_ID"]);
  });
});
