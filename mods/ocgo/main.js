// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// ocgo: a read-only console over the `ocgo` CLI. Three stacked sections —
// Usage, Burn, Capacity — each fed by one command:
//
//   ocgo usage --json      current windows per key (5h / Weekly / Monthly)
//   ocgo burn --json       projected drain and forward blackout windows
//   ocgo capacity --json   measured demand and remaining capacity
//
// The pane reads and draws. It never writes a file, never changes a setting
// and never sends anything anywhere: the only program it runs is `ocgo`, and
// only with `--json`.
//
// The decisions live in ocgo.js (what a payload means) and format.js (how a
// number is spelled); this file only gives them elements.
//
// One rule carries the whole screen: a section that cannot be read says so,
// in words, and the pane is never blank.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, exec, home, theme } from "herdr";
import {
  barPct,
  parseBurn,
  parseCapacity,
  parseUsage,
  toneForBurn,
  toneForHeadroom,
  toneForStatus,
} from "./ocgo.js";
import {
  emptyLine,
  fmtCount,
  fmtDurationNs,
  fmtHours,
  fmtPct,
  fmtPlan,
  fmtUntil,
  readingLine,
  unavailableLine,
  windowLabel,
} from "./format.js";

/**
 * @typedef {import("./ocgo.js").UsageSection} UsageSection
 * @typedef {import("./ocgo.js").BurnSection} BurnSection
 * @typedef {import("./ocgo.js").CapacitySection} CapacitySection
 * @typedef {import("./ocgo.js").UsageKey} UsageKey
 * @typedef {import("./ocgo.js").BurnProvider} BurnProvider
 * @typedef {import("./ocgo.js").BurnWindow} BurnWindow
 * @typedef {import("./ocgo.js").CapacityProvider} CapacityProvider
 * @typedef {import("./ocgo.js").CapacityWindow} CapacityWindow
 * The shell declares `theme(): Record<string, string>`, but every `text_color`
 * wants a `#rrggbb`. One cast at the boundary keeps the call sites honest.
 * @typedef {Record<string, `#${string}`>} Theme
 * @typedef {`#${string}`} Color
 * The context of one host call, and the one that may outlive it.
 * @typedef {import("gpui-kit").Context} Cx
 * @typedef {import("gpui-kit").AsyncContext} AsyncCx
 * @typedef {import("gpui-kit").Task} Task
 */

/** How often the pane re-reads the three commands. */
const REFRESH_MS = 30000;

/** The width of a window bar, in pixels. The fill is a share of it. */
const BAR_W = 116;

/**
 * The program, found the way the rc line finds it: on the PATH the app was
 * started with, else in `~/.local/bin`, else in `~/.cargo/bin`. The shell
 * re-parses the command line, so the search is a script and not an argument
 * list. `$0` is "ocgo"; the arguments follow it.
 */
const FIND = 'PATH="${PATH:+$PATH:}$HOME/.local/bin:$HOME/.cargo/bin"; export PATH; f="$(command -v ocgo 2>/dev/null)"; if [ ! -x "$f" ]; then f="$HOME/.local/bin/ocgo"; fi; if [ ! -x "$f" ]; then f="$HOME/.cargo/bin/ocgo"; fi; if [ ! -x "$f" ]; then echo "cannot run ocgo: not on PATH, in ~/.local/bin or in ~/.cargo/bin" >&2; exit 127; fi; exec "$f" "$@"';

/**
 * Runs one ocgo command. A machine with no `sh` (Windows) goes straight to
 * the absolute path instead.
 * @param {string[]} args
 * @param {{timeout?: number}} options
 * @returns {Promise<{code: number, stdout: string, stderr: string}>}
 */
async function runOcgo(args, options) {
  try {
    return await exec("sh", ["-c", FIND, "ocgo", ...args], options);
  } catch (e) {
    return await exec(`${home()}/.local/bin/ocgo`, args, options);
  }
}

export default class Ocgo extends View {
  /** @param {any} _props @param {AsyncCx} cx */
  init(_props, cx) {
    /** @type {{usage: UsageSection, burn: BurnSection, capacity: CapacitySection}} */
    this.state = {
      usage: { ok: false, reason: "reading", keys: [] },
      burn: { ok: false, reason: "reading", providers: [] },
      capacity: { ok: false, reason: "reading", providers: [], measured: { sessions: 0, requests: 0, reqPerHourPerChat: 0, chatsPerHour: 0, maxConcurrency: 0, since: "" } },
    };
    this.at = 0;
    this.loading = false;
    /** Whether the first read has finished: before it, a section is reading. */
    this.loaded = false;
    /** @type {Task} the poll, so it can be cancelled when the copy closes */
    this.poll = null;
    // `herdr-app check` runs init() for real but never waits for spawned work,
    // so a read or the poll started here would only be stranded. The
    // synchronous render, from the reading state above, is what check proves.
    if (checking()) return;
    this.load(cx);
    this.poll = cx.timer.every(REFRESH_MS, (cx) => this.load(cx));
  }

  /**
   * Stops the poll when this copy of the mod closes.
   * @param {AsyncCx} _cx
   */
  close(_cx) {
    if (this.poll) {
      this.poll.cancel();
      this.poll = null;
    }
  }

  /**
   * Reads all three commands and replaces the screen with what they said.
   * One command failing does not lose the other two: each section carries its
   * own reason.
   * @param {Cx} cx
   */
  load(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const [usage, burn, capacity] = await Promise.all([
          this.readUsage(),
          this.readBurn(),
          this.readCapacity(),
        ]);
        this.state = { usage, burn, capacity };
        this.at = Date.now();
        this.loaded = true;
      } finally {
        this.loading = false;
        cx.notify();
      }
    });
  }

  /**
   * The reason a command failed, in one line. An exit code on its own says
   * nothing a reader can act on, so the output's last line comes first.
   * @param {number} code
   * @param {string} stdout
   * @param {string} stderr
   * @returns {string}
   */
  failure(code, stdout, stderr) {
    const out = `${stderr || ""}${stdout || ""}`.split("\n").map((l) => l.trim()).filter(Boolean);
    if (code === 127) return out[out.length - 1] || "ocgo could not be started";
    return out[out.length - 1] || `ocgo exited with code ${code}`;
  }

  /**
   * Runs one command and hands its stdout to a reader.
   * @param {string[]} args
   * @returns {Promise<{code: number, stdout: string, stderr: string}>}
   */
  async run(args) {
    try {
      return await runOcgo(args, { timeout: 20000 });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return { code: 127, stdout: "", stderr: message };
    }
  }

  /** @returns {Promise<UsageSection>} */
  async readUsage() {
    const r = await this.run(["usage", "--json"]);
    if (!r || r.code !== 0) return { ok: false, reason: this.failure(r ? r.code : 127, r ? r.stdout : "", r ? r.stderr : ""), keys: [] };
    return parseUsage(r.stdout);
  }

  /** @returns {Promise<BurnSection>} */
  async readBurn() {
    const r = await this.run(["burn", "--json"]);
    if (!r || r.code !== 0) return { ok: false, reason: this.failure(r ? r.code : 127, r ? r.stdout : "", r ? r.stderr : ""), providers: [] };
    return parseBurn(r.stdout);
  }

  /** @returns {Promise<CapacitySection>} */
  async readCapacity() {
    const r = await this.run(["capacity", "--json"]);
    if (!r || r.code !== 0) {
      return {
        ok: false,
        reason: this.failure(r ? r.code : 127, r ? r.stdout : "", r ? r.stderr : ""),
        providers: [],
        measured: { sessions: 0, requests: 0, reqPerHourPerChat: 0, chatsPerHour: 0, maxConcurrency: 0, since: "" },
      };
    }
    return parseCapacity(r.stdout);
  }

  /**
   * The colour a tone names. Only the tokens the other mods use.
   * @param {Theme} t
   * @param {"done"|"working"|"blocked"|"muted"} tone
   * @returns {Color}
   */
  tone(t, tone) {
    if (tone === "done") return t.done;
    if (tone === "working") return t.working;
    if (tone === "blocked") return t.blocked;
    return t.muted;
  }

  /**
   * A window bar: the track, and the share of it that is used.
   * @param {Theme} t
   * @param {number} pct 0..100
   * @param {Color} color
   */
  bar(t, pct, color) {
    const filled = Math.round((BAR_W * pct) / 100);
    return div().w(BAR_W).h(6).rounded(3).bg(t.border)
      .child(div().h(6).rounded(3).bg(color).w(filled));
  }

  /**
   * A row of a section: a label, a bar, a number and a note.
   * @param {Theme} t
   * @param {string} id
   * @param {string} label
   * @param {number} pct
   * @param {Color} color
   * @param {string} value
   * @param {string} note
   */
  barRow(t, id, label, pct, color, value, note) {
    return h_flex().id(id).gap(6).items_center()
      .child(div().w(54).text_size(9.5).text_color(t.dim).child(label))
      .child(this.bar(t, pct, color))
      .child(div().w(44).text_size(9.5).text_color(color).child(value))
      .child(div().flex_1().truncate().text_size(9).text_color(t.dim).child(note));
  }

  /**
   * The heading of a section, and the note that says which command fed it.
   * @param {Theme} t
   * @param {string} title
   * @param {string} source
   * @param {string} note
   */
  sectionHead(t, title, source, note) {
    return h_flex().gap(6).items_center()
      .child(div().text_size(11.5).font_semibold().text_color(t.foreground).child(title))
      .child(div().text_size(9).text_color(t.dim).child(source))
      .child(div().flex_1())
      .when(Boolean(note), (el) => el.child(div().text_size(9).text_color(t.dim).child(note)));
  }

  /**
   * A section: its heading and its rows.
   * @param {Theme} t
   * @param {string} id
   * @param {string} title
   * @param {string} source
   * @param {string} note
   * @param {any[]} rows
   */
  section(t, id, title, source, note, rows) {
    return v_flex().id(id).gap(5).p(7).rounded(7).bg(t.raised).border_1().border_color(t.border)
      .child(this.sectionHead(t, title, source, note))
      .children(rows);
  }

  /**
   * The row a section shows while its command is still running.
   * @param {Theme} t
   * @param {string} title
   */
  readingRow(t, title) {
    return div().text_size(10.5).text_color(t.muted).child(readingLine(title));
  }

  /**
   * The row a section shows when it could not be read. Never empty.
   * @param {Theme} t
   * @param {string} title
   * @param {string} reason
   */
  unavailableRow(t, title, reason) {
    return div().text_size(10.5).text_color(t.blocked).child(unavailableLine(title, reason));
  }

  /**
   * One key's rows: its name, then a bar per window.
   * @param {Theme} t
   * @param {UsageKey} key
   * @param {number} now
   */
  usageKey(t, key, now) {
    const head = h_flex().gap(6).items_center()
      .child(div().text_size(11).font_medium().text_color(t.foreground).child(key.name))
      .child(div().text_size(9).text_color(t.dim).child(key.provider))
      .child(div().flex_1());
    if (key.error) {
      return v_flex().id(`usage-${key.name}`).gap(2)
        .child(head)
        .child(div().text_size(10).text_color(t.blocked).child(`unavailable — ${key.error}`));
    }
    if (!key.windows.length) {
      return v_flex().id(`usage-${key.name}`).gap(2)
        .child(head)
        .child(div().text_size(10).text_color(t.dim).child("no windows reported"));
    }
    return v_flex().id(`usage-${key.name}`).gap(2)
      .child(head)
      .children(key.windows.map((w) => {
        const pct = barPct(w.used);
        const color = this.tone(t, toneForStatus(w.status));
        return this.barRow(t, `usage-${key.name}-${w.kind}`, windowLabel(w.kind), pct, color, fmtPct(pct),
          `${w.status} · resets ${fmtUntil(w.resetsAt, now)}`);
      }));
  }

  /** @param {Theme} t @param {number} now */
  usageSection(t, now) {
    const s = this.state.usage;
    if (!this.loaded) return this.section(t, "ocgo-usage", "Usage", "ocgo usage --json", "", [this.readingRow(t, "usage")]);
    if (!s.ok) return this.section(t, "ocgo-usage", "Usage", "ocgo usage --json", "", [this.unavailableRow(t, "usage", s.reason)]);
    if (!s.keys.length) return this.section(t, "ocgo-usage", "Usage", "ocgo usage --json", "", [div().text_size(10.5).text_color(t.muted).child(emptyLine("usage"))]);
    const limited = s.keys.filter((k) => k.windows.some((w) => w.status !== "ok")).length;
    return this.section(t, "ocgo-usage", "Usage", "ocgo usage --json", `${s.keys.length} keys · ${limited} limited`,
      s.keys.map((k) => this.usageKey(t, k, now)));
  }

  /**
   * One burn window: how full it is now, how full it is projected to get, and
   * when it goes dark.
   * @param {Theme} t
   * @param {string} provider
   * @param {BurnWindow} w
   * @param {number} now
   */
  burnWindowRow(t, provider, w, now) {
    const pct = barPct(w.percentNow);
    const color = this.tone(t, toneForBurn(w.percentNow, w.percentProj));
    const dark = w.blackoutFrom
      ? `blackout ${fmtUntil(w.blackoutFrom, now)} for ${fmtHours(w.blackoutHours)}`
      : "no blackout in the horizon";
    // A plan is one key's whole window, so the count is a count.
    const note = `now ${fmtPct(pct)} · projected ${fmtPct(w.percentProj)} · plans ${fmtPlan(w.plansUsed)} → ${fmtPlan(w.plansProjected)}`;
    const tail = `${note} · ${dark} · ${fmtDurationNs(w.blackoutNs)} dark in the horizon · peak ${fmtPct(w.peakUtil * 100)}`;
    return v_flex().id(`burn-${provider}-${w.kind}`).gap(1)
      .child(this.barRow(t, `burn-${provider}-${w.kind}-bar`, windowLabel(w.kind), pct, color, fmtPct(pct), note))
      .child(div().pl(60).text_size(9).text_color(t.dim).child(tail));
  }

  /**
   * One provider's burn rows.
   * @param {Theme} t
   * @param {BurnProvider} p
   * @param {number} now
   */
  burnProvider(t, p, now) {
    return v_flex().id(`burn-${p.provider}`).gap(4)
      .child(h_flex().gap(6).items_center()
        .child(div().text_size(11).font_medium().text_color(t.foreground).child(p.provider))
        .child(div().text_size(9).text_color(t.dim).child(`${p.keys} keys · ${p.injections} injected windows`)))
      .children(p.windows.map((w) => this.burnWindowRow(t, p.provider, w, now)));
  }

  /** @param {Theme} t @param {number} now */
  burnSection(t, now) {
    const s = this.state.burn;
    if (!this.loaded) return this.section(t, "ocgo-burn", "Burn", "ocgo burn --json", "", [this.readingRow(t, "burn")]);
    if (!s.ok) return this.section(t, "ocgo-burn", "Burn", "ocgo burn --json", "", [this.unavailableRow(t, "burn", s.reason)]);
    if (!s.providers.length) return this.section(t, "ocgo-burn", "Burn", "ocgo burn --json", "", [div().text_size(10.5).text_color(t.muted).child(emptyLine("burn"))]);
    return this.section(t, "ocgo-burn", "Burn", "ocgo burn --json", `${s.providers.length} providers`,
      s.providers.map((p) => this.burnProvider(t, p, now)));
  }

  /**
   * One capacity window: how much of it is still free, and what that free
   * share can still serve. The headroom is a pool's free capacity as a
   * percent of one key's window, so it can be above 100: the bar is a
   * window, the number is the truth.
   * @param {Theme} t
   * @param {string} provider
   * @param {CapacityWindow} w
   */
  capacityWindowRow(t, provider, w) {
    const pct = barPct(w.headroom);
    const color = this.tone(t, toneForHeadroom(w.headroom));
    const note = `${fmtCount(w.requestsSupported)} more requests · ${fmtHours(w.hoursSupported)} of demand`;
    return this.barRow(t, `capacity-${provider}-${w.kind}`, windowLabel(w.kind), pct, color, fmtPct(w.headroom), note);
  }

  /**
   * One provider's capacity rows.
   * @param {Theme} t
   * @param {CapacityProvider} p
   */
  capacityProvider(t, p) {
    return v_flex().id(`capacity-${p.provider}`).gap(4)
      .child(h_flex().gap(6).items_center()
        .child(div().text_size(11).font_medium().text_color(t.foreground).child(p.provider))
        .child(div().text_size(9).text_color(t.dim).child(`${fmtCount(p.requests)} requests · ${Math.round(p.requestsPerHour)}/h`)))
      .children(p.windows.map((w) => this.capacityWindowRow(t, p.provider, w)));
  }

  /** @param {Theme} t */
  capacitySection(t) {
    const s = this.state.capacity;
    if (!this.loaded) return this.section(t, "ocgo-capacity", "Capacity", "ocgo capacity --json", "", [this.readingRow(t, "capacity")]);
    if (!s.ok) return this.section(t, "ocgo-capacity", "Capacity", "ocgo capacity --json", "", [this.unavailableRow(t, "capacity", s.reason)]);
    const m = s.measured;
    const demand = div().text_size(10).text_color(t.muted)
      .child(`${fmtCount(m.sessions)} sessions · ${fmtCount(m.requests)} requests · ${m.reqPerHourPerChat.toFixed(1)} req/h/chat · ${m.chatsPerHour.toFixed(1)} chats/h · peak concurrency ${m.maxConcurrency}`);
    if (!s.providers.length) {
      return this.section(t, "ocgo-capacity", "Capacity", "ocgo capacity --json", "", [demand, div().text_size(10.5).text_color(t.muted).child(emptyLine("capacity"))]);
    }
    return this.section(t, "ocgo-capacity", "Capacity", "ocgo capacity --json", m.since ? `measured since ${m.since.slice(0, 10)}` : "",
      [demand, ...s.providers.map((p) => this.capacityProvider(t, p))]);
  }

  /**
   * The button that reads the three commands again.
   * @param {Theme} t
   * @param {string} id
   * @param {string} text
   * @param {(cx: Cx) => void} action
   */
  button(t, id, text, action) {
    return h_flex().id(id).h(24).px(9).items_center().rounded(6).border_1().border_color(t.input).bg(t.raised)
      .cursor_pointer().hover((/** @type {any} */ s) => s.opacity(0.88))
      .on_click((_e, cx) => action(cx))
      .child(div().text_size(11).text_color(t.foreground).child(text));
  }

  /** @param {Theme} t */
  header(t) {
    const stamp = this.at ? `updated ${new Date(this.at).toTimeString().slice(0, 5)}` : "reading…";
    return h_flex().gap(8).items_center()
      .child(div().text_size(14).font_semibold().text_color(t.foreground).child("OCGO"))
      .child(div().text_size(10).text_color(t.dim).child(stamp))
      .child(div().flex_1())
      .child(div().text_size(9.5).text_color(t.dim).child("click to refresh"))
      .child(this.button(t, "ocgo-refresh", this.loading ? "Reading…" : "Refresh", (cx) => this.load(cx)));
  }

  /** @param {Cx} _cx */
  render(_cx) {
    const t = /** @type {Theme} */ (theme());
    const now = Date.now();
    return v_flex().id("ocgo").w_full().h_full().p(10).gap(7).text_size(13).bg(t.background)
      .cursor_pointer()
      .on_click((_e, cx) => this.load(cx))
      .child(this.header(t))
      .child(v_flex().flex_1().gap(7).overflow_y_scroll().children([
        this.usageSection(t, now),
        this.burnSection(t, now),
        this.capacitySection(t),
      ]));
  }
}
