# herdr-layout-editor

A mouse-driven inspector for the live Herdr layout.

Status: WORKS for viewing and toggling. Resizing is deliberately not implemented.

## What it shows

The live layout tree from `layout()`, flattened with indentation by depth. Each row
carries the node type, its id, its size, and a toggle control.

Verified 2026-11-29T01:59Z in a full-width tab at 2560x1356, rendering 16 nodes:

```
root        (row)
  sidebar   (column)  268px
    brand     (block)  46px
    spaces    (block)
    agents    (block)  6x? w
    sidebar-footer
  work      (row)
    work-body (column)
      main    (column) 810px?
        sub-split (row)
          pane-body (column)
            files
            changes
        status  (block) 24px
```

## What the toggle does

Clicking a row's control calls `run("layout.toggle", { id })` and refreshes.

`layout.toggle` is exactly reversible: calling it twice returns the node to its
previous state. Hidden rows also render dimmed, so state is legible even if the
control glyph is unclear.

## Why resize is not offered

`layout.resize` accepts `px` or `weight`, but neither the docs nor the command
listing states whether `px` is a delta or an absolute size. Tested on a cloned
layout (`layout.clone --name main --as main-resize-probe`) so the real one could
not be damaged, and the result was inconclusive rather than obvious:

| Target | Command | Written result |
| --- | --- | --- |
| `sidebar` (268px, `resizable: false`) | `layout.resize --id sidebar --px 40` | unchanged, still 268px, and the command still returned `ok` |
| `main` (no explicit px) | `layout.resize --id main --px 40` | two new `"px": 320` entries appeared; neither 40 nor an obvious delta |

Two findings worth keeping: resize silently no-ops on a non-resizable node while
still reporting success, and its effect on a resizable node is not a plain
absolute-or-delta. That is exactly why the editor only offers toggle.

The clone was removed afterwards and the real layout was left byte-identical
(sidebar still 268px).

## Known rendering limitation

The first version labelled the control "shown"/"hidden" and it wrapped into an
unreadable vertical sliver, because the control sat in a squeezed flex row and
`.w(46)` did not take effect. Replaced with a single ASCII character, which cannot
wrap. Unicode circles were tried first and rendered as tofu boxes in the current
font, so ASCII it is.

## No auto-mount

`mod.json` deliberately omits `place`, so this never appears unasked. Mount it:

```
herdr-app do tab.new --mod herdr-layout-editor
```

## Packaging

Lives only at `%APPDATA%\herdr-app\mods\herdr-layout-editor\`, outside any git
repository. Not versioned, not backed up. Same gap as `jcode-applet`.
