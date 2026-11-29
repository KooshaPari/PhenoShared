import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, checking, appHome } from "herdr";

// Jcode applet: shows whether the jcode bridge is reachable, and what state the
// agent is in. It spawns nothing and holds no credentials. If the bridge is down
// it says so; it never starts the bridge.

const DEFAULT_PORT = 47821;
const REFRESH_MS = 5000;

export default class JcodeApplet extends View {
  init(_props, cx) {
    const p = (props && props()) || {};
    this.port = Number(p.port) || DEFAULT_PORT;
    this.state = "unknown";
    this.detail = "";
    this.jcode = null;
    this.at = 0;
    this.busy = false;

    // A check renders the view once; it must not touch the network.
    if (checking()) {
      this.state = "unprobed";
      this.detail = "not probed during check";
      return;
    }
    this.probe(cx);
    cx.timer.every(REFRESH_MS, (cx) => this.probe(cx));
  }

  url() {
    return `http://127.0.0.1:${this.port}/health`;
  }

  probe(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        // No timeout option is exposed to mods, so the bridge must answer
        // /health quickly. A closed port refuses immediately, which is the
        // common "bridge is not running" case.
        const r = await fetch(this.url(), { method: "GET" });
        const body = await r.json().catch(() => null);
        if (r.ok && body && body.status === "ok") {
          this.state = "up";
          this.jcode = body.jcode ?? null;
          this.detail = "";
        } else {
          this.state = "degraded";
          this.detail = (body && body.reason) || `HTTP ${r.status}`;
        }
      } catch (e) {
        this.state = "down";
        this.detail = String((e && e.message) || e);
      } finally {
        this.busy = false;
        this.at = Date.now();
        cx.notify();
      }
    });
  }

  tone(t) {
    return this.state === "up" ? t.ansi2
      : this.state === "degraded" ? t.ansi3
      : this.state === "down" ? t.ansi1
      : t.dim;
  }

  label() {
    return this.state === "up" ? "Bridge connected"
      : this.state === "degraded" ? "Bridge up, daemon down"
      : this.state === "down" ? "Bridge not running"
      : this.state === "unprobed" ? "Not probed (check)"
      : "Unknown";
  }

  hint(t) {
    if (this.state === "up") {
      // Basename only: a full path char-wraps one letter per line in a narrow pane.
      const bin = this.jcode ? String(this.jcode).split(/[\\/]/).pop() : null;
      return bin ? `jcode ${bin}` : "jcode connected";
    }
    if (this.state === "degraded") return this.detail || "daemon not running";
    if (this.state === "down") {
      return `expected on 127.0.0.1:${this.port} - start the bridge yourself, this mod will not`;
    }
    return this.detail;
  }

  render() {
    const t = theme();
    const stamp = this.at ? new Date(this.at).toTimeString().slice(0, 8) : "never";
    return v_flex().id("jcode-root").size_full().bg(t.surface).gap(10).p(12)
      .child(h_flex().h(28).items_center().gap(8)
        .child(div().flex_none().text_size(13).font_semibold().text_color(t.foreground).child("Jcode"))
        .child(div().flex_1().min_w(0))
        .child(div().flex_none().text_size(10.5).text_color(t.dim).child(stamp)))
      .child(div().p(10).rounded(8).border(1).border_color(this.tone(t)).flex_col().gap(4)
        .child(div().min_w(0).truncate().text_size(11.5).text_color(this.tone(t)).child(this.label()))
        .child(div().min_w(0).truncate().text_size(10.5).text_color(t.muted).child(this.hint(t))))
      .child(div().flex_1())
      .child(div().min_w(0).truncate().text_size(10).text_color(t.dim)
        .child("No credentials. No spawned processes. Bridge is operator-started."));
  }
}
