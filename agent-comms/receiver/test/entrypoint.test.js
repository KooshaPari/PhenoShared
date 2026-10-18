// Regression test for the silent wake outage.
//
// The receiver auto-starts itself only when it is the process entrypoint. That guard used
// to be `import.meta.url === `file://${process.argv[1]}``, which compares this module's
// RESOLVED realpath against the path AS TYPED. Under a symlinked parent directory or a
// symlinked launch path the two differ, the guard went false, main() never ran, and the
// process printed NOTHING and exited 0 -- with no port bound. A supervisor reading that
// clean exit concluded the receiver was healthy while no wake path existed at all.
//
// This test therefore must spawn a real child process through a symlink and observe the
// bind. Re-importing the module in-process could never catch the bug.

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, symlink, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ENTRYPOINT = fileURLToPath(new URL("../src/index.js", import.meta.url));
const TOKEN = "synthetic-test-token-not-real-0000";

/**
 * Spawn the entrypoint and observe whether it actually bound a port.
 *
 * PORT. The child is launched with WAKE_RECEIVER_PORT=0 and we read the real bound port
 * back from its "[wake] listening" line. The previous `freePort()` helper probed an
 * ephemeral port, CLOSED it, then handed the released number to the child -- a TOCTOU race,
 * because under `node --test` the files run concurrently and any other test could take that
 * port in the gap. Letting the OS assign the port removes the race entirely.
 *
 * TEARDOWN. `t.after` is registered immediately after spawn and kills the child on EVERY
 * path: success, assertion failure, or timeout. Without it the two BINDING tests left a
 * live child holding a port, which kept the event loop alive and hung the whole file until
 * the runner's file-level timeout (280s) -- all assertions had already passed.
 *
 * @param {string} launchPath path handed to `node`, which may be a symlink
 * @param {{stateDir: string, token?: string}} options
 * @param {import("node:test").TestContext} t
 * @returns {Promise<{stdout: string, stderr: string, exitCode: number | null, bound: boolean, port: number | null}>}
 */
async function spawnReceiver(launchPath, { stateDir, token = TOKEN }, t) {
  const child = spawn(process.execPath, [launchPath], {
    env: {
      ...process.env,
      WAKE_RECEIVER_TOKEN: token,
      WAKE_RECEIVER_PORT: "0", // ephemeral; the real port comes back on the listening line
      WAKE_RECEIVER_STATE: stateDir,
      WAKE_RECEIVER_DRY_RUN: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  // Registered the instant the child exists, so no path can leak it.
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGKILL");
      await Promise.race([
        new Promise((resolve) => child.once("close", resolve)),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
    }
  });

  const LISTENING = /\[wake\] listening on http:\/\/127\.0\.0\.1:(\d+)\/wake/;

  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    stdout += chunk;
  });
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });

  /** @type {{code: number | null}} */
  const exit = { code: null };
  const closed = new Promise((resolve) => {
    // 'close' fires only after the process exited AND all its stdio streams ended, so
    // stdout/stderr are complete when this resolves. ('end' is unsafe here: it may already
    // have fired before we attach a listener.)
    child.once("close", (code) => {
      exit.code = code;
      resolve(undefined);
    });
  });

  // Wait until the child has bound (listening line), exited, or is clearly stuck.
  //
  // TIMEOUT. Node startup on this machine measures 2-5s under load, so 5s was not enough:
  // the loop expired, SIGKILLed a child that was about to exit 1 on its own, and the test
  // then asserted `exitCode === 1` against a null it had itself caused. Only SIGKILL when
  // the child is genuinely unresponsive (i.e. it neither bound nor exited); a child that
  // has already announced its failure is given time to exit so its code can be observed.
  const TIMEOUT_MS = 30_000;
  const startedAt = Date.now();
  // Poll until the child either bound (listening line) or exited. A child that has printed
  // "startup failed" is NOT killed here: letting it exit is what makes its code observable.
  while (Date.now() - startedAt < TIMEOUT_MS) {
    if (LISTENING.test(stdout)) break;
    if (exit.code !== null) break;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  if (exit.code === null && !LISTENING.test(stdout)) {
    // Still no evidence of either outcome: reap it so nothing is left running.
    child.kill("SIGKILL");
  } else if (exit.code === null) {
    // The child bound and is still running. Reap it here, ALWAYS. Leaving it alive keeps
    // the test runner's event loop open, so the FILE never exits and the suite hangs
    // until the harness timeout. This is not optional cleanup: a bound receiver is a
    // long-lived process by design.
    child.kill("SIGKILL");
  }
  await Promise.race([
    closed,
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ]);

  const boundPort = stdout.match(LISTENING)?.[1];
  return {
    stdout,
    stderr,
    exitCode: exit.code,
    bound: LISTENING.test(stdout),
    port: boundPort ? Number(boundPort) : null,
  };
}

describe("entrypoint detection", () => {
  test("a symlinked launch path binds the port instead of exiting 0 in silence", async (t) => {
    const stateDir = await mkdtemp(join(tmpdir(), "wake-entry-state-"));
    const linkDir = await mkdtemp(join(tmpdir(), "wake-entry-link-"));
    const linkPath = join(linkDir, "index.js");

    // Launch through a symlink, exactly as a supervisor using a non-realpath would.
    await symlink(ENTRYPOINT, linkPath);
    assert.notEqual(linkPath, ENTRYPOINT, "the launch path must actually be a symlink");

    t.after(async () => {
      await rm(stateDir, { recursive: true, force: true });
      await rm(linkDir, { recursive: true, force: true });
    });

    const { stdout, stderr, exitCode, bound } = await spawnReceiver(linkPath, { stateDir }, t);

    // The historical bug: guard false, main() never ran, process exited 0, nothing bound.
    assert.equal(
      bound,
      true,
      `a symlinked launch path must bind (exitCode=${exitCode}, stderr: ${stderr})`,
    );
    assert.notEqual(
      exitCode,
      0,
      `the receiver must not report a clean exit when it never started (stderr: ${stderr})`,
    );
    assert.match(
      stdout,
      /\[wake\] listening on http:\/\/127\.0\.0\.1:\d+\/wake/,
      "a symlinked launch path must bind and print the listening line",
    );
  });

  test("a realpath launch path still binds", async (t) => {
    const stateDir = await mkdtemp(join(tmpdir(), "wake-entry-state-"));
    t.after(async () => {
      await rm(stateDir, { recursive: true, force: true });
    });

    const { stdout, exitCode, bound, port } = await spawnReceiver(ENTRYPOINT, { stateDir }, t);

    assert.equal(bound, true, "the realpath launch path must still bind");
    assert.notEqual(exitCode, 0, "a running receiver is killed, never a clean exit");
    assert.match(stdout, /\[wake\] listening on http:\/\/127\.0\.0\.1:\d+\/wake/);
    // WAKE_RECEIVER_PORT=0 must yield a real, OS-assigned port reported back on the
    // listening line. This is what removed the probe-and-release TOCTOU race.
    assert.ok(
      port !== null && port > 0 && port <= 65535,
      `an ephemeral port must be reported back (got ${port})`,
    );
  });

  test("startup failure exits non-zero and explains itself on stderr", async (t) => {
    const stateDir = await mkdtemp(join(tmpdir(), "wake-entry-state-"));
    const linkDir = await mkdtemp(join(tmpdir(), "wake-entry-link-"));
    t.after(async () => {
      await rm(stateDir, { recursive: true, force: true });
      await rm(linkDir, { recursive: true, force: true });
    });

    // No token: main() throws. Even reached via a symlink this must never look healthy.
    const linkPath = join(linkDir, "index.js");
    await symlink(ENTRYPOINT, linkPath);

    const { stdout, stderr, exitCode, bound } = await spawnReceiver(
      linkPath,
      { stateDir, token: "" },
      t,
    );

    assert.equal(exitCode, 1, "a failed startup must be a non-zero exit");
    assert.equal(bound, false, "a failed startup must never look like a bound receiver");
    assert.equal(stdout, "", "nothing may be printed as if the receiver were up");
    assert.match(stderr, /WAKE_RECEIVER_TOKEN is required/);
  });
});
