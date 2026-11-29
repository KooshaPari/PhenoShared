import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, layout, run, checking } from "herdr";

// Mouse-driven layout inspector.
//
// Deliberately limited to reach and toggle. Both are exactly reversible:
// `layout.toggle` puts a node back the way it was. Resizing is NOT offered here
// because `layout.resize` takes a px or weight value whose semantics (delta vs
// absolute) are undocumented, and guessing at it would distort the person's live
// layout with no reliable undo. Reading the tree, hiding a panel and showing it
// again carries no such risk.

const INDENT_PX = 14;

function flatten(node, depth, out, hiddenSet) {
  if (!node || typeof node !== "object") return out;
  const id = typeof node.id === "string" ? node.id : null;
  if (id) {
    out.push({
      id,
      type: typeof node.type === "string" ? node.type : "?",
      depth,
      size: sizeOf(node),
      resizable: node.resizable === true,
      hidden: hiddenSet.has(id),
      leaf: !Array.isArray(node.children) || node.children.length === 0,
    });
  }
  if (Array.isArray(node.children)) {
    for (const c of node.children) flatten(c, id ? depth + 1 : depth, out, hiddenSet);
  }
  return out;
}

function sizeOf(node) {
  const s = node.size;
  if (!s || typeof s !== "object") return null;
  if (typeof s.px === "number") return s.px + "px";
  if (typeof s.weight === "number") return "w " + s.weight;
  if (typeof s.flex === "number") return "flex " + s.flex;
  return null;
}

export default class LayoutEditor extends View {
  init(_props, cx) {
    this.hidden = new Set();
    this.error = null;
    this.last = null;
    this.reload();
  }

  tree() {
    try {
      const t = layout();
      return t && typeof t === "object" ? t : null;
    } catch (e) {
      this.error = String((e && e.message) || e);
      return null;
    }
  }

  rows() {
    const t = this.tree();
    if (!t) return [];
    return flatten(t, 0, [], this.hidden);
  }

  reload() {
    // Re-read on demand: the tree is live state, not a snapshot to cache.
    this.rows();
  }

  toggle(id) {
    try {
      run("layout.toggle", { id });
      if (this.hidden.has(id)) this.hidden.delete(id);
      else this.hidden.add(id);
      this.error = null;
    } catch (e) {
      this.error = String((e && e.message) || e);
    }
  }

  show(id) {
    try {
      run("layout.show", { id });
      this.hidden.delete(id);
      this.error = null;
    } catch (e) {
      this.error = String((e && e.message) || e);
    }
  }

  row(t, r) {
    // A single glyph rather than a word: a squeezed flex row wrapped "shown" into
    // a vertical sliver, and a one-character label cannot wrap.
    const toggleBtn = div()
      .id("t-" + r.id)
      .px(7)
      .py(2)
      .rounded(4)
      .border(1)
      .border_color(r.hidden ? t.border : t.ansi2)
      .text_color(r.hidden ? t.dim : t.ansi2)
      .text_size(11)
      .flex_none()
      .hover((s) => s.bg(t.hover))
      .on_click(() => {
        this.toggle(r.id);
      })
      .child(r.hidden ? "+" : "-");

    return h_flex()
      .w(560)
      .gap(6)
      .items_center()
      .pl(6 + r.depth * INDENT_PX)
      .pr(6)
      .py(2)
      .child(div().flex_none().text_size(10.5).text_color(t.dim).child(r.type))
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(11)
          .text_color(r.hidden ? t.dim : t.foreground)
          .child(r.id)
      )
      .child(
        div()
          .flex_none()
          .text_size(10)
          .text_color(t.muted)
          .child(r.size ? r.size : "")
      )
      .child(toggleBtn);
  }

  render() {
    const t = theme();
    const rows = this.rows();

    return v_flex()
      .id("layout-editor-root")
      .size_full()
      .bg(t.surface)
      .child(
        h_flex()
          .h(34)
          .px(10)
          .flex_none()
          .items_center()
          .gap(8)
          .border_b(1)
          .border_color(t.border)
          .child(div().text_size(12.5).font_semibold().text_color(t.foreground).child("Layout"))
          .child(div().flex_1().min_w(0).truncate().text_size(10).text_color(t.dim)
            .child(rows.length + " nodes"))
      )
      .child(
        v_flex()
          .id("layout-list")
          .flex_1()
          .overflow_y_scrollbar()
          .children(rows.map((r) => this.row(t, r)))
      )
      .when(Boolean(this.error), (el) =>
        el.child(
          div()
            .px(10)
            .py(6)
            .flex_none()
            .border_t(1)
            .border_color(t.ansi1)
            .text_size(10.5)
            .text_color(t.ansi1)
            .child(this.error)
        )
      )
      .child(
        div()
          .px(10)
          .py(6)
          .flex_none()
          .border_t(1)
          .border_color(t.border)
          .text_size(9.5)
          .text_color(t.dim)
          .child("Toggle is reversible. Resize is not offered: its px semantics are undocumented.")
      );
  }
}
