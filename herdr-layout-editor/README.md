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
listing states what they mean. Tested four times, each on a cloned layout so the
real one could not be damaged. Every call returned `ok`. None changed the file:

| Target | Node kind | Command | Result |
| --- | --- | --- | --- |
| `sidebar` | column, `resizable: false`, 268px | `--px 40` | unchanged, still 268px |
| `main` | block (content leaf) | `--px 40` | two unrelated `"px": 320` entries appeared; target untouched |
| `main` | block | `--weight 2` | no change at all |
| `work-body` | row (a real split) | `--weight 2` | no change at all |

So `layout.resize` reports success and modifies nothing, on every node kind
available in this layout. It is not that the semantics are subtle; the command is
effectively a no-op here. A plausible cause, unverified: `layout.set` documents
that shipped layouts accept only click/look fields and not structure, and a
`layout.clone` copy may inherit that restriction.

Conclusion: resize cannot be offered honestly on top of this command. It would
need either an upstream fix or the documented rule for what makes a node
resizable.

All probes were deleted and the real layout was left unchanged (sidebar 268px,
four layout files as before).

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
