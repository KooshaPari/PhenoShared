# Superseded Windows window managers

## komorebi 0.1.41

Removed on 2026-11-28. Reasons: Komori's PolyForm licence and whkd daemon sprawl. The files in `wm/windows/komorebi/` remain as a historical record and are intentionally not deleted.

## FancyWM

Rejected on 2026-11-28. Launching it opened a grey window covering the screen, and the user force-quit it repeatedly. Do not reinstall it without investigating that overlay defect first.

## Geometry solver limitation

GlazeWM's IPC accepts commands, not arbitrary rectangles, so a geometry solver cannot drive it directly. There is no `wm/research/` file in this repository yet; this note records the limitation until research is added.
