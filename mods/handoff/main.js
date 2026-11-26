// SPDX-FileCopyrightText: 2026 Phenotype
// SPDX-License-Identifier: Apache-2.0

// handoff: read-only. A guided handoff drawn from an event log the mod builds
// in memory: four steps, a typed form, three cells, and the record of every
// accepted change. Nothing here reads a file, runs a program, writes anything,
// or reaches the network, and no button sends the handoff anywhere — the last
// state it can reach is `ready`, whose delivery line is a constant.
//
// The decisions live in handoff.js; this file only gives them elements.
//
// Where the text fields come from: `Input` and `InputState` are declared in
// `gpui-base`, not `gpui-kit`, even though `herdr-app types` writes one flat
// .d.ts and they read as one module there. Importing them from the kit compiles
// and then fails `herdr-app check` with "Could not find export 'Input' in
// module 'gpui-kit'" - the check resolves the real module, the .d.ts does not
// make the boundary visible.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, Input, InputState } from "gpui-base";
import { checking, theme } from "herdr";
import {
  FIELDS,
  DELIVERY,
  STAGES,
  applyEvent,
  blank,
  emptyCells,
  event,
  eventLine,
  nextId,
  preview,
  redact,
  replay,
  stageNote,
  stageOf,
} from "./handoff.js";
import { FIXTURE } from "./fixture.js";

/**
 * @typedef {import("./handoff.js").Ledger} Ledger
 * @typedef {import("./handoff.js").Stage} Stage
 * @typedef {import("./handoff.js").Cells} Cells
 * @typedef {import("./handoff.js").HandoffEvent} HandoffEvent
 * The shell declares `theme(): Record<string, string>`, but every `text_color`
 * wants a `#rrggbb`. One cast at the boundary keeps the call sites honest.
 * @typedef {Record<string, `#${string}`>} Theme
 * @typedef {any} Cx
 */

/** The steps of the guide, in order. A step is "current" while the stage still
 *  needs it; nothing is ever skipped. */
const STEPS = [
  { n: 1, title: "Scope" },
  { n: 2, title: "Evidence" },
  { n: 3, title: "Review" },
  { n: 4, title: "Handoff" },
];

/** Which verdicts a fixture can stand in for. A reader that runs a command can
 *  report the rest; this mod invents none of them. */
const VERDICT_CHOICES = ["PASS", "FAIL", "STALE", "UNKNOWN"];

export default class Handoff extends View {
  /** @param {any} _props @param {Cx} _cx */
  init(_props, _cx) {
    // The fixture is a log, so the opening ledger is a replay of it. That makes
    // the first render a real derivation, not a snapshot, and it means a replay
    // bug shows up as a wrong screen rather than a wrong test only.
    this.ledger = replay(blank(), FIXTURE.events);
    this.lastOutcome = "applied";
    /** @type {Record<string, string>} live text that is not yet a record */
    this.drafts = {};
    /** @type {Record<string, any>} */
    this.inputs = {};
    // `herdr-app check` runs init() for real, so the retained input states are
    // started only in a live window. A check still renders from the replay,
    // and each row falls back to its committed value, which is the same path a
    // failed host call already takes.
    if (checking()) return;
    for (const f of FIELDS) {
      if (f.kind === "text") this.input("field:" + f.name, this.ledger.fields[f.name] ?? "");
    }
    this.input("cell:machine:evidence", this.ledger.cells.machine.evidence);
    this.input("cell:agent:evidence", this.ledger.cells.agent.evidence);
    this.input("cell:human:note", this.ledger.cells.human.note);
  }

  /**
   * A retained text state, created in `init` or a handler — never in render.
   * Text becomes a record on `submit`/`blur`, not on every keystroke: a log of
   * keystrokes is not an audit trail. A failed host call leaves `null`, and the
   * row falls back to the committed value, so `check` still renders.
   * @param {string} key
   * @param {string} value
   */
  input(key, value) {
    try {
      const state = InputState.new({ value });
      state.on("change", () => {
        this.drafts[key] = state.value();
        // A live draft, not a record: nothing to notify beyond the problems line.
      });
      state.on("submit", (_e, cx) => this.commit(key, state.value(), cx));
      state.on("blur", (_e, cx) => this.commit(key, state.value(), cx));
      this.inputs[key] = state;
    } catch (_e) {
      this.inputs[key] = null;
    }
  }

  /**
   * Commits one text input. The guard is the idempotency boundary a human can
   * feel: blurring without an edit records nothing, so the log stays a record
   * of changes rather than of focus.
   * @param {string} key
   * @param {string} raw
   * @param {Cx} cx
   */
  commit(key, raw, cx) {
    const value = typeof raw === "string" ? raw : "";
    delete this.drafts[key];
    const at = Date.now();
    if (key.startsWith("field:")) {
      const name = key.slice("field:".length);
      if ((this.ledger.fields[name] ?? "") === value) {
        cx.notify();
        return;
      }
      this.apply(event(this.ledger, "form.set", { field: name, value }, at), cx);
      return;
    }
    const [_, cell, field] = key.split(":");
    const committed = cell === "human"
      ? this.ledger.cells.human[field === "note" ? "note" : "by"]
      : deadCellOf(this.ledger.cells, cell, field);
    if (committed === value) {
      cx.notify();
      return;
    }
    this.apply(event(this.ledger, "cell.set", { cell, field, value }, at), cx);
  }

  /**
   * Applies one event and keeps the outcome. A rejection leaves the ledger
   * object untouched; the footer says why, so a refusal is visible rather than
   * silent.
   * @param {HandoffEvent} ev
   * @param {Cx} cx
   */
  apply(ev, cx) {
    const step = applyEvent(this.ledger, ev);
    this.ledger = step.ledger;
    this.lastOutcome = step.outcome;
    cx.notify();
  }

  /** @param {Cx} cx */
  ready(cx) {
    this.apply(event(this.ledger, "handoff.ready", {}, Date.now()), cx);
  }

  /** @param {Cx} cx */
  reset(cx) {
    this.apply(event(this.ledger, "handoff.reset", { title: this.ledger.title }, Date.now()), cx);
    for (const [key, state] of Object.entries(this.inputs)) {
      if (!state) continue;
      state.set_value("");
      this.drafts[key] = "";
    }
    cx.notify();
  }

  /** The live form: committed records, with uncommitted drafts laid over them. */
  live() {
    return { ...this.ledger.fields, ...this.draftsFields() };
  }

  draftsFields() {
    /** @type {Record<string, string>} */
    const out = {};
    for (const [key, value] of Object.entries(this.drafts)) {
      if (key.startsWith("field:")) out[key.slice("field:".length)] = value;
    }
    return out;
  }

  /** @param {Stage} stage @param {Theme} t */
  stageColor(stage, t) {
    if (stage === "ready") return t.done;
    if (stage === "blocked") return t.blocked;
    if (stage === "draft") return t.muted;
    return t.working;
  }

  /** @param {Theme} t */
  header(t) {
    const stage = stageOf(this.ledger.fields, this.ledger.cells).stage;
    return v_flex().gap(2)
      .child(h_flex().items_center().gap(8)
        .child(div().text_size(14).font_semibold().text_color(t.foreground).child(redact(this.ledger.title) || "Handoff"))
        .child(div().flex_1())
        .child(div().px(6).py(2).rounded(5).bg(t.raised).border_1().border_color(t.border)
          .child(div().text_size(10.5).font_medium().text_color(this.stageColor(stage, t)).child(stage.replace("_", " "))))
        .child(div().px(6).py(2).rounded(5).bg(t.raised)
          .child(div().text_size(9.5).text_color(t.dim).child("fixture only"))))
      .child(div().text_size(10).text_color(t.dim).child(stageNote(stage)));
  }

  /** @param {Theme} t */
  rail(t) {
    const stage = stageOf(this.ledger.fields, this.ledger.cells).stage;
    const form = stageOf(this.live(), emptyCells()).form;
    const at = stepOf(stage, form.problems.map((p) => p.field));
    return h_flex().gap(6).children(STEPS.map((s) => {
      const current = s.n === at;
      const done = s.n < at;
      return h_flex().id(`step-${s.n}`).gap(4).items_center()
        .child(div().text_size(10).font_medium().text_color(current ? t.foreground : done ? t.done : t.dim).child(String(s.n)))
        .child(div().text_size(10).text_color(current ? t.foreground : done ? t.done : t.dim).child(s.title));
    }));
  }

  /** @param {Theme} t */
  problems(t) {
    const form = stageOf(this.live(), this.ledger.cells).form;
    if (!form.problems.length) return div();
    return v_flex().gap(1).p(6).rounded(6).bg(t.raised)
      .children(form.problems.map((p) => div().text_size(10).text_color(t.blocked).child(redact(p.message))));
  }

  /** @param {Theme} t */
  form(t) {
    const problems = stageOf(this.live(), this.ledger.cells).form.problems;
    const byField = new Map(problems.map((p) => [p.field, p.message]));
    return v_flex().gap(6).children(FIELDS.map((f) => {
      const problem = byField.get(f.name);
      const state = this.inputs["field:" + f.name];
      const value = this.live()[f.name] ?? "";
      const row = v_flex().gap(2)
        .child(h_flex().gap(4).items_center()
          .child(div().text_size(10).text_color(problem ? t.blocked : t.muted)
            .child(f.label + (f.required ? "" : " · optional")))
          .when(Boolean(problem), (el) => el.child(div().text_size(9.5).text_color(t.blocked).child(redact(problem)))))
        .when(f.kind === "enum", (el) => el.child(this.chips(t, "enum-" + f.name, f.options, value, (opt, cx) =>
          this.apply(event(this.ledger, "form.set", { field: f.name, value: opt }, Date.now()), cx))))
        .when(f.kind === "text", (el) => (state
          ? el.child(div().h(26).child(Input.new(state)))
          : el.child(div().py(2).child(div().text_size(11).text_color(value ? t.foreground : t.dim)
            .child(value ? redact(value) : `(no input: ${f.hint})`)))))
        .when(f.kind === "text" && !value, (el) => el.child(div().text_size(9.5).text_color(t.dim).child(f.hint)));
      return v_flex().id("field-" + f.name).gap(1).child(row);
    }));
  }

  /**
   * A row of pick-one chips. Every value is one of a fixed set, so a wrong value
   * is not expressible in the UI and is still rejected in handoff.js.
   * @param {Theme} t
   * @param {string} id
   * @param {string[]} options
   * @param {string} current
   * @param {(value: string, cx: Cx) => void} pick
   */
  chips(t, id, options, current, pick) {
    return h_flex().gap(4).children(options.map((opt) => {
      const chosen = current === opt;
      return div().id(`${id}-${opt}`).px(7).py(3).rounded(5).border_1()
        .border_color(chosen ? t.solid : t.input)
        .bg(chosen ? t.selected : t.background)
        .cursor_pointer().hover((/** @type {any} */ s) => s.opacity(0.88))
        .on_click((_e, cx) => pick(opt, cx))
        .child(div().text_size(10.5).text_color(chosen ? t.foreground : t.muted).child(opt));
    }));
  }

  /** @param {Theme} t */
  cells(t) {
    const c = this.ledger.cells;
    /** @param {string} label @param {string} note @param {any} chipsRow @param {string} key */
    const row = (label, note, chipsRow, key) => v_flex().gap(2).p(6).rounded(6).bg(t.raised).border_1().border_color(t.border)
      .child(h_flex().gap(6).items_center()
        .child(div().w(58).text_size(10).font_medium().text_color(t.muted).child(label))
        .child(chipsRow))
      .child(this.evidenceRow(t, label, note, key));
    return v_flex().gap(5)
      .child(row("machine", "a verdict a command returned", this.chips(t, "machine", VERDICT_CHOICES, c.machine.verdict, (v, cx) =>
        this.apply(event(this.ledger, "cell.set", { cell: "machine", field: "verdict", value: v }, Date.now()), cx)), "cell:machine:evidence"))
      .child(row("agent", "a claim a machine confirmed", this.chips(t, "agent", ["confirmed", "unconfirmed"], c.agent.confirmed ? "confirmed" : "unconfirmed", (v, cx) =>
        this.apply(event(this.ledger, "cell.set", { cell: "agent", field: "confirmed", value: v === "confirmed" }, Date.now()), cx)), "cell:agent:evidence"))
      .child(row("human", "a person attesting", this.chips(t, "human", ["attested", "not attested"], c.human.attested ? "attested" : "not attested", (v, cx) =>
        this.apply(event(this.ledger, "cell.set", { cell: "human", field: "attested", value: v === "attested" }, Date.now()), cx)), "cell:human:note"));
  }

  /** @param {Theme} t @param {string} label @param {string} note @param {string} key */
  evidenceRow(t, label, note, key) {
    const state = this.inputs[key];
    const committed = label === "machine" ? this.ledger.cells.machine.evidence
      : label === "agent" ? this.ledger.cells.agent.evidence
        : this.ledger.cells.human.note;
    return state
      ? div().h(24).child(Input.new(state))
      : div().text_size(10).text_color(committed ? t.muted : t.dim).child(committed ? redact(committed) : note);
  }

  /** @param {Theme} t */
  handoffPanel(t) {
    const p = preview(this.ledger);
    const stage = stageOf(this.ledger.fields, this.ledger.cells).stage;
    /** @param {string} k @param {string} v */
    const line = (k, v) => h_flex().gap(6)
      .child(div().w(62).text_size(9.5).text_color(t.dim).child(k))
      .child(div().flex_1().text_size(10).text_color(v ? t.foreground : t.dim).child(v || "(not set)"));
    return v_flex().gap(3).p(7).rounded(7).bg(t.popover).border_1().border_color(t.solid)
      .child(h_flex().items_center().justify_between()
        .child(div().text_size(11).font_medium().text_color(t.foreground).child("Would hand over"))
        .child(div().text_size(9.5).text_color(t.dim).child(DELIVERY)))
      .child(line("title", p.title))
      .child(line("repo", p.repo))
      .child(line("intent", p.intent))
      .child(line("command", p.command))
      .child(line("expected", p.expected))
      .child(line("records", `${p.first ?? "none"} → ${p.last ?? "none"}${p.ready ? ` (ready ${p.ready})` : ""}`))
      .child(h_flex().gap(6).items_center().pt(2)
        .child(h_flex().id("ready").h(24).px(9).items_center().rounded(6).border_1()
          .border_color(stage === "ready" ? t.solid : t.input)
          .bg(stage === "ready" ? t.selected : t.raised)
          .cursor_pointer().hover((/** @type {any} */ s) => s.opacity(0.88))
          .on_click((_e, cx) => this.ready(cx))
          .child(div().text_size(11).text_color(stage === "ready" ? t.foreground : t.dim).child("Record ready")))
        .child(div().text_size(9.5).text_color(t.dim).child("records the terminal event; sends nothing")));
  }

  /** @param {Theme} t */
  log(t) {
    const events = this.ledger.events.slice(-8);
    return v_flex().gap(2)
      .child(h_flex().items_center().justify_between()
        .child(div().text_size(10).font_medium().text_color(t.muted).child("Records"))
        .child(div().text_size(9.5).text_color(t.dim).child(`${this.ledger.events.length} accepted · next ${nextId(this.ledger)}`)))
      .children(events.map((ev) => {
        const mark = ev.id === this.ledger.first ? "first" : ev.id === this.ledger.ready ? "ready" : ev.id === this.ledger.last ? "last" : "";
        return h_flex().gap(6)
          .child(div().w(52).text_size(9.5).text_color(t.dim).child(ev.id))
          .child(div().flex_1().truncate().text_size(9.5).text_color(t.muted).child(eventLine(ev)))
          .when(Boolean(mark), (el) => el.child(div().text_size(9).text_color(t.working).child(mark)));
      }));
  }

  /** @param {Theme} t */
  footer(t) {
    const stage = stageOf(this.ledger.fields, this.ledger.cells).stage;
    const uncommitted = Object.keys(this.draftsFields()).length;
    return h_flex().gap(6).items_center().pt(2)
      .child(div().text_size(9.5).text_color(t.dim)
        .child(`${STAGES.length} stages · ${this.lastOutcome}${uncommitted ? ` · ${uncommitted} uncommitted` : ""}`))
      .child(div().flex_1())
      .when(stage === "ready", (el) => el.child(div().text_size(9.5).text_color(t.done).child("ready is not delivered")))
      .child(h_flex().id("reset").h(24).px(9).items_center().rounded(6).border_1().border_color(t.input)
        .bg(t.raised).cursor_pointer().hover((/** @type {any} */ s) => s.opacity(0.88))
        .on_click((_e, cx) => this.reset(cx))
        .child(div().text_size(11).text_color(t.foreground).child("Reset")));
  }

  /** @param {Cx} _cx */
  render(_cx) {
    const t = /** @type {Theme} */ (theme());
    return v_flex().id("handoff").w_full().h_full().p(10).gap(7).text_size(13)
      .child(this.header(t))
      .child(this.rail(t))
      .child(v_flex().flex_1().gap(7).overflow_y_scroll().children([
        this.form(t),
        this.problems(t),
        this.cells(t),
        this.handoffPanel(t),
        this.log(t),
      ]))
      .child(this.footer(t));
  }
}

// ---------------------------------------------------------------------------
// Small helpers that need no host call.

/** @param {Cells} cells @param {string} cell @param {string} field */
function deadCellOf(cells, cell, field) {
  if (cell === "machine") return field === "evidence" ? cells.machine.evidence : "";
  if (cell === "agent") return field === "evidence" ? cells.agent.evidence : "";
  return field === "note" ? cells.human.note : cells.human.by;
}

/**
 * Which step the guide is on. Steps 1 and 2 are the form; step 3 is the cells;
 * step 4 is the handoff itself, and it is only current once nothing is missing.
 * @param {Stage} stage
 * @param {string[]} problemFields
 */
function stepOf(stage, problemFields) {
  if (stage !== "draft") return stage === "ready" ? 4 : 3;
  return problemFields.some((f) => f === "command" || f === "expected") ? 2 : 1;
}
