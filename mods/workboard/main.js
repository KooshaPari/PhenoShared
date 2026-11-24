// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// workboard: read-only. One board file in, one board on screen: five lanes of
// cards, each card's three cells, and the evidence behind the card you pick.
// Every fact comes from the JSON the file already holds; nothing here runs a
// program, reads a second file, writes anything, or reaches the network. The
// decisions live in board.js; this file only gives them elements.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState } from "gpui-base";
import { readTextFile, props, appHome, shared, theme, checking } from "herdr";
import { summarize, evidenceText, cellSummary, redact, ageText } from "./board.js";

/**
 * @typedef {import("./board.js").Card} Card
 * @typedef {import("./board.js").Source} Source
 * @typedef {{id: string, title: string, cards: Card[]}} Lane
 * @typedef {{title: string, lanes: Lane[], sources: Source[], problems: string[]}} Summary
 * The shell declares `theme(): Record<string, string>`, but every `text_color`
 * wants a `#rrggbb`, and the values really are hex. One cast at the boundary
 * keeps the other forty call sites honest.
 * @typedef {Record<string, `#${string}`>} Theme
 * @typedef {any} Cx
 */

// A board file, in the order a caller can point at one: the props a tab or a
// pane was opened with, then a value another mod set, then the copy this mod
// ships, then the app folder where it would be installed.
const candidates = () => {
  const given = props() ?? {};
  const file = given.file ?? shared("workboard.file");
  return [
    typeof given.board === "object" && given.board !== null ? { board: given.board } : null,
    typeof file === "string" && file ? { path: file } : null,
    { path: "fixtures/board.json" },
    { path: `${appHome()}/mods/workboard/fixtures/board.json` },
  ].filter(Boolean);
};

export default class Workboard extends View {
  /** @param {any} _props @param {Cx} cx */
  init(_props, cx) {
    this.state = { loading: true };
    this.board = null;
    this.selected = null;
    this.evidence = null;
    this.width = 0;
    this.file = null;
    this.load(cx);
  }

  async read() {
    for (const candidate of candidates()) {
      if (candidate.board) return { board: candidate.board, file: "(given as a prop)" };
      let text;
      try {
        text = await readTextFile(candidate.path, { on: props()?.machine ?? null });
      } catch (_e) {
        text = null;
      }
      if (text === null) continue;
      try {
        return { board: JSON.parse(text), file: candidate.path };
      } catch (e) {
        return { error: `${candidate.path}: ${String(e)}` };
      }
    }
    return { missing: true };
  }

  /** @param {Cx} cx */
  load(cx) {
    this.state = { loading: true };
    cx.notify();
    // `herdr-app check` runs init() for real but never waits for spawned work,
    // so a read started here would only be stranded. The synchronous render is
    // what check has to prove. A human sees the refresh happen in the app.
    if (checking()) return;
    cx.spawn(async (/** @type {Cx} */ cx) => {
      const read = await this.read();
      if (read.error || read.missing) {
        this.board = null;
        this.state = read.missing
          ? { error: `No board file. Give this mod \`props.file\`, or put one at ${appHome()}/mods/workboard/fixtures/board.json.` }
          : { error: read.error };
      } else {
        this.file = read.file;
        this.board = summarize(read.board, Date.now());
        this.state = {};
        const board = /** @type {Summary} */ (this.board);
        if (this.selected && !board.lanes.some((l) => l.cards.some((c) => c.id === this.selected))) {
          this.selected = null;
          this.evidence = null;
        }
      }
      cx.notify();
    });
  }

  // A picked card's evidence, built where the host call is allowed: in a
  // handler, never in render. Selection is a view fact, so it is not saved.
  /** @param {Card} card @param {Cx} cx */
  select(card, cx) {
    this.selected = this.selected === card.id ? null : card.id;
    if (this.selected === null) {
      this.evidence = null;
    } else {
      const text = evidenceText(card);
      try {
        this.evidence = EditorState.new({ value: text, readonly: true, soft_wrap: true, line_numbers: false, folding: false });
      } catch (_e) {
        this.evidence = null;
        this.evidenceText = text;
      }
    }
    cx.notify();
  }

  /** @param {Theme} t */
  header(t) {
    const b = /** @type {Summary|null} */ (this.board);
    /** @param {string} id */
    const count = (id) => b?.lanes.find((l) => l.id === id)?.cards.length ?? 0;
    /** @param {string} id @param {`#${string}`} color */
    const part = (id, color) => h_flex().gap(4).items_center()
      .child(div().text_size(11).text_color(color).font_medium().child(String(count(id))))
      .child(div().text_size(11).text_color(t.dim).child(id.replace("_", " ")));
    return h_flex().items_center().gap(10)
      .child(div().text_size(14).font_semibold().text_color(t.foreground).child(b?.title ?? "Workboard"))
      .child(div().flex_1())
      .when(Boolean(b), (el) => el
        .child(part("blocked", t.blocked))
        .child(part("agent_check", t.working))
        .child(part("done", t.done)));
  }

  // The four sources the board reports on, as cells: a verdict and how long ago
  // it was observed. A PASS past its freshness is drawn as STALE.
  /** @param {Theme} t */
  sources(t) {
    const b = /** @type {Summary|null} */ (this.board);
    if (!b?.sources.length) return div();
    return h_flex().gap(6).children(b.sources.map((s) => {
      const color = s.verdict === "PASS" ? t.done : s.verdict === "STALE" ? t.working : s.verdict === "UNKNOWN" ? t.muted : t.blocked;
      return v_flex().id(`source-${s.id}`).gap(0).px(7).py(4).rounded(6).bg(t.raised).border_1().border_color(t.border)
        .child(h_flex().gap(5).items_center()
          .child(div().text_size(11).font_medium().text_color(t.foreground).child(String(s.label ?? s.id)))
          .child(div().text_size(10.5).text_color(color).child(s.verdict))
          .child(div().text_size(10).text_color(t.dim).child(ageText(s.age_s))))
        .when(Boolean(s.evidence), (el) => el.child(div().text_size(10).text_color(t.dim).child(redact(String(s.evidence)))));
    }));
  }

  /** @param {Theme} t @param {Card} c */
  card(t, c) {
    const chosen = this.selected === c.id;
    return v_flex().id(`card-${c.id}`).gap(1).p(6).rounded(5).w_full().cursor_pointer()
      .bg(chosen ? t.selected : t.background)
      .border_1().border_color(chosen ? t.solid : t.input)
      .hover((s) => s.opacity(0.9))
      .on_click((_e, cx) => this.select(c, cx))
      .child(div().text_size(12).text_color(t.foreground).child(redact(c.title)))
      .child(div().text_size(10).text_color(t.dim).child(redact(`${c.source?.kind ?? "?"} · ${cellSummary(c)}`)));
  }

  /** @param {Theme} t @param {Lane} lane @param {boolean} wide */
  lane(t, lane, wide) {
    const head = h_flex().items_center().justify_between()
      .child(div().text_size(11).font_medium().text_color(t.muted).child(lane.title))
      .child(div().text_size(10.5).text_color(t.dim).child(String(lane.cards.length)));
    const body = lane.cards.length
      ? v_flex().gap(4).children(lane.cards.map((c) => this.card(t, c)))
      : div().text_size(10.5).text_color(t.dim).child("nothing here");
    const column = v_flex().gap(5).p(7).rounded(7).bg(t.raised).border_1().border_color(t.border).child(head).child(body);
    return wide ? column.flex_1().min_w(150) : column.w_full();
  }

  // Columns when there is width for them (opened as a tab or a wide split);
  // stacked lanes in a narrow dock. Same data, same order.
  /** @param {Theme} t */
  lanes(t) {
    const b = /** @type {Summary} */ (this.board);
    const wide = this.width >= 780;
    return wide
      ? h_flex().gap(7).items_start().children(b.lanes.map((l) => this.lane(t, l, true)))
      : v_flex().gap(7).children(b.lanes.map((l) => this.lane(t, l, false)));
  }

  /** @param {Theme} t */
  panel(t) {
    const b = /** @type {Summary|null} */ (this.board);
    const card = b?.lanes.flatMap((l) => l.cards).find((c) => c.id === this.selected);
    if (!card) return div();
    return v_flex().gap(4).p(8).rounded(7).bg(t.popover).border_1().border_color(t.solid)
      .child(h_flex().items_center().justify_between()
        .child(div().text_size(11).font_medium().text_color(t.foreground).child("Evidence"))
        .child(div().text_size(10.5).text_color(t.dim).child("read-only")))
      .child(this.evidence
        ? div().h(210).child(Editor.new(this.evidence))
        : div().text_size(11).text_color(t.muted).child(this.evidenceText ?? evidenceText(card)));
  }

  /** @param {Theme} t */
  footer(t) {
    const b = /** @type {Summary|null} */ (this.board);
    const problems = b?.problems?.length ?? 0;
    return h_flex().items_center().gap(8).pt(2)
      .child(div().flex_1().truncate().text_size(10).text_color(t.dim)
        .child(redact(this.file ?? "")))
      .when(problems > 0, (el) => el.child(div().text_size(10.5).text_color(t.blocked).child(`${problems} problem(s)`)))
      .child(h_flex().id("refresh").h(24).px(9).items_center().rounded(6).border_1().border_color(t.input)
        .bg(t.raised).text_size(11).text_color(t.foreground).cursor_pointer().hover((s) => s.opacity(0.88))
        .on_click((_e, cx) => this.load(cx)).child("Refresh"));
  }

  /** @param {Cx} cx */
  render(cx) {
    const t = /** @type {Theme} */ (theme());
    const s = this.state;
    const items = [this.header(t)];
    if (s.loading) items.push(div().text_size(12).text_color(t.muted).child("Reading the board..."));
    else if (s.error) items.push(v_flex().gap(4)
      .child(div().text_size(12).text_color(t.blocked).child("The board could not be read."))
      .child(div().text_size(10.5).text_color(t.dim).child(redact(s.error))));
    else {
      if (this.board.problems.length) items.push(v_flex().gap(2).p(6).rounded(6).bg(t.raised)
        .children(this.board.problems.map((p) => div().text_size(10.5).text_color(t.blocked).child(redact(p)))));
      items.push(this.sources(t), this.lanes(t), this.panel(t));
    }
    items.push(this.footer(t));
    return v_flex().id("workboard").w_full().h_full().p(10).gap(7).text_size(13)
      .on_size_change((/** @type {{width: number}} */ size, /** @type {Cx} */ cx) => {
        const wasWide = this.width >= 780;
        this.width = size.width;
        if ((size.width >= 780) !== wasWide) cx.notify();
      })
      .children(items);
  }
}
