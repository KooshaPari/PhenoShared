// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// appcenter: the app center. One pane that lists every applet installed on
// this machine and opens one in a pane when it is clicked.
//
// The registry is the LOCAL FILESYSTEM: the app's mods directory. There is no
// service, no HTTP API and no database. The mod runs one small shell program
// to list that directory, and reads each entry's mod.json with the host's file
// reader.
//
//   <registry>/<name>/mod.json   the applet's title and the place it wants
//   <registry>/<name>/main.js     the view the app opens in a pane
//
// Clicking a row asks the app to open that applet beside it:
//
//   run("pane.split", { direction: "right", mod: "<name>" })
//
// The decisions live in appcenter.js (what the listing means) and format.js
// (how it is spelled); this file only gives them elements.
//
// One rule carries the screen: the pane is never blank. A registry that cannot
// be read says why and names the paths it tried; an applet whose mod.json
// cannot be read keeps its row and says why.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { appHome, checking, exec, home, readTextFile, run, theme } from "herdr";
import { DISCOVERY, buildRegistry, parseDiscovery } from "./appcenter.js";
import {
  emptyLine,
  errorLine,
  noViewLine,
  openedLine,
  placeLabel,
  readingLine,
  unavailableLine,
} from "./format.js";

/**
 * @typedef {import("./appcenter.js").Discovery} Discovery
 * @typedef {import("./appcenter.js").Registry} Registry
 * @typedef {import("./appcenter.js").Row} Row
 * The shell declares `theme(): Record<string, string>`, but every `text_color`
 * wants a `#rrggbb`. One cast at the boundary keeps the call sites honest.
 * @typedef {Record<string, `#${string}`>} Theme
 * The context of one host call, and the one that may outlive it.
 * @typedef {import("gpui-kit").Context} Cx
 * @typedef {import("gpui-kit").AsyncContext} AsyncCx
 * @typedef {import("gpui-kit").Task} Task
 */

/** How often the pane re-reads the registry. A mod can be installed at any time. */
const REFRESH_MS = 30000;

/** How long the discovery program may take before it is given up on. */
const DISCOVER_MS = 10000;

export default class Appcenter extends View {
  /** @param {any} _props @param {AsyncCx} cx */
  init(_props, cx) {
    /** @type {Registry|null} the registry as it was last read */
    this.registry = null;
    /** Whether the first read has finished: before it, the pane is reading. */
    this.loaded = false;
    this.loading = false;
    /** The applet that was opened last, or the empty string. */
    this.opened = "";
    this.at = 0;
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
   * Reads the registry and replaces the screen with what it found.
   * @param {Cx} cx
   */
  load(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        this.registry = await this.read();
        this.loaded = true;
        this.at = Date.now();
      } finally {
        this.loading = false;
        cx.notify();
      }
    });
  }

  /**
   * The registry, as the model: the listing first, then each applet's
   * mod.json. A listing that failed loses everything; a mod.json that failed
   * costs that one row its title and nothing else.
   * @returns {Promise<Registry>}
   */
  async read() {
    const discovery = await this.discover();
    if (!discovery.ok) {
      return { ok: false, path: discovery.path, rows: [], reason: discovery.reason };
    }
    /** @type {Record<string, {text: string|null, error: string}>} */
    const entries = {};
    for (const entry of discovery.names) {
      entries[entry.name] = await this.readManifest(`${discovery.path}/${entry.name}/mod.json`);
    }
    return buildRegistry(discovery, entries);
  }

  /**
   * Runs the discovery program and reads what it printed.
   *
   * The registry is the app's own mods directory, and the app knows where that
   * is: appHome() is the home it resolved (HERDR_APP_HOME, else
   * XDG_CONFIG_HOME/herdr-app, else ~/.config/herdr-app). The default path
   * stays as the fallback for an environment where the app has no home of its
   * own to give.
   * @returns {Promise<Discovery>}
   */
  async discover() {
    try {
      const app = (appHome() || "").trim();
      const registry = app ? `${app}/mods` : `${home()}/.config/herdr-app/mods`;
      const r = await exec(
        "sh",
        ["-c", DISCOVERY, "appcenter", registry],
        { timeout: DISCOVER_MS },
      );
      if (r.code !== 0) {
        const detail = `${r.stderr || ""}${r.stdout || ""}`
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
          .pop();
        return {
          ok: false,
          path: "",
          tried: [],
          misses: [],
          names: [],
          reason: `the discovery command failed: ${detail || `it exited with code ${r.code}`}`,
        };
      }
      return parseDiscovery(r.stdout);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return {
        ok: false,
        path: "",
        tried: [],
        misses: [],
        names: [],
        reason: `the discovery command could not be started: ${message}`,
      };
    }
  }

  /**
   * Reads one mod.json. A file that is not there and a file that could not be
   * read are different failures, and each says which it was.
   * @param {string} path
   * @returns {Promise<{text: string|null, error: string}>}
   */
  async readManifest(path) {
    try {
      const text = await readTextFile(path);
      return { text, error: "" };
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return { text: null, error: message };
    }
  }

  /**
   * Opens an applet beside this pane, and says which one was opened.
   * @param {string} name
   * @param {Cx} cx
   */
  open(name, cx) {
    run("pane.split", { direction: "right", mod: name });
    this.opened = name;
    cx.notify();
  }

  /**
   * One applet: its title, the place it asked for, and its name when the
   * title is not the name. A row that cannot be read says so instead of
   * showing nothing.
   * @param {Theme} t
   * @param {Row} row
   */
  row(t, row) {
    const title = h_flex().gap(6).items_center()
      .child(div().text_size(11.5).font_medium().text_color(t.foreground).child(row.title))
      .child(div().flex_1())
      .child(div().text_size(9).text_color(t.dim).child(placeLabel(row.placeKind, row.place)));
    const notes = [];
    if (row.title !== row.name) {
      notes.push(div().text_size(9.5).text_color(t.dim).child(row.name));
    }
    if (row.error) {
      notes.push(div().text_size(9.5).text_color(t.blocked).child(errorLine(row.error)));
    }
    if (!row.view) {
      notes.push(div().text_size(9.5).text_color(t.muted).child(noViewLine()));
    }
    return v_flex().id(`app-${row.name}`).gap(1).px(7).py(5).rounded(5).w_full()
      .bg(t.raised).border_1().border_color(t.border)
      .when(row.view, (el) => el
        .cursor_pointer()
        .hover((/** @type {any} */ s) => s.opacity(0.9))
        .on_click((_e, cx) => this.open(row.name, cx)))
      .child(title)
      .children(notes);
  }

  /**
   * The list: every applet the registry holds, in the order the model sorted
   * them.
   * @param {Theme} t
   */
  list(t) {
    const reg = this.registry;
    if (!this.loaded) {
      return [div().text_size(11).text_color(t.muted).child(readingLine("apps"))];
    }
    if (!reg || !reg.ok) {
      return [div().text_size(11).text_color(t.blocked).child(unavailableLine("apps", reg?.reason ?? ""))];
    }
    if (!reg.rows.length) {
      return [div().text_size(11).text_color(t.muted).child(emptyLine("apps"))];
    }
    return reg.rows.map((row) => this.row(t, row));
  }

  /**
   * The button that reads the registry again.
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
    const reg = this.registry;
    const count = reg && reg.ok ? `${reg.rows.length} applets` : "";
    const stamp = this.at ? `updated ${new Date(this.at).toTimeString().slice(0, 5)}` : "reading…";
    return h_flex().gap(8).items_center()
      .child(div().text_size(14).font_semibold().text_color(t.foreground).child("Apps"))
      .child(div().text_size(10).text_color(t.dim).child(count))
      .child(div().flex_1())
      .child(div().text_size(9.5).text_color(t.dim).child(stamp))
      .child(this.button(t, "appcenter-refresh", this.loading ? "Reading…" : "Refresh", (cx) => this.load(cx)));
  }

  /** @param {Theme} t */
  footer(t) {
    const reg = this.registry;
    return h_flex().gap(8).items_center()
      .child(div().flex_1().truncate().text_size(9).text_color(t.dim)
        .child(reg && reg.ok ? reg.path : "the registry could not be read"))
      .child(div().text_size(9).text_color(t.dim).child("click an applet to open it"));
  }

  /** @param {Cx} _cx */
  render(_cx) {
    const t = /** @type {Theme} */ (theme());
    return v_flex().id("appcenter").w_full().h_full().p(10).gap(7).text_size(13).bg(t.background)
      .child(this.header(t))
      .when(Boolean(this.opened), (el) => el
        .child(div().text_size(10.5).text_color(t.done).child(openedLine(this.opened))))
      .child(v_flex().flex_1().gap(5).overflow_y_scroll().children(this.list(t)))
      .child(this.footer(t));
  }
}
