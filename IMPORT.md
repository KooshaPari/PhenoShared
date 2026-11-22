# Importing into Wallpaper Engine (2.8.42)

Install verified at `C:\Program Files (x86)\Steam\steamapps\common\wallpaper_engine`.

## Click path

1. Launch Wallpaper Engine (Steam -> Library -> Wallpaper Engine -> Play), or right-click
   its tray icon and choose **Open Wallpaper Engine**.
2. In the browser window click **Create Wallpaper** (bottom-left of the window).
3. In the Create Wallpaper dialog choose **Open wallpaper**.
4. Navigate to `C:\Users\koosh\CodeProjects\video-wallpaper` and select **index.html**,
   then confirm.
5. The wallpaper is now in **Installed / My Wallpapers**. Click it and choose
   **Apply wallpaper** (or right-click -> Apply).

The editor writes a `project.json` next to it if one is missing, but this repo already
ships a canonical one (`type: web`, `file: index.html`), so no project copy is created.

## Settings

Select the wallpaper in the browser; its properties appear in the right-hand panel
(or right-click the wallpaper -> **Properties**):

| Property | What it does |
| --- | --- |
| Parallax Strength | How far depth pushes the image (0 = flat, 1 = strong) |
| Mouse Smoothing | Pointer lag, 0 = snappy, 100 = very floaty |
| Audio Sensitivity | Multiplier on the audio bands, 0 = ignores audio |
| Glow | Bloom amount driven by mid/high bands |
| Particles | Master switch for the dust/bokeh layer |
| Particle Count | Number of particles, 0-320 |
| Clock | Shows the time/date in the bottom-right |
| Saturation / Brightness / Vignette | Colour grade |
| Scheme Color | UI accent colour only, never affects the render |

Changes apply live, no reload needed. Settings are stored per wallpaper by Wallpaper
Engine, not in this repo.

## Audio

The audio-reactive layers need Wallpaper Engine's audio capture: **Settings -> Audio**
(or the Audio tab in the main window) -> enable **Audio processing** / system audio
capture. With it off the wallpaper falls back to a built-in synthetic beat, so it still
moves.
