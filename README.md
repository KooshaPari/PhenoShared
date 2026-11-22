# Neon Drift: depth-parallax video wallpaper

A Wallpaper Engine **web** wallpaper built from a generated abstract video.
The source clip is re-projected in real time through a per-frame monocular
depth map, so the image moves with genuine parallax instead of a flat pan.

![preview](preview.jpg)

| | |
|---|---|
| Type | Wallpaper Engine `web` project |
| Entry | `index.html` |
| Source clip | `assets/source.mp4`, 1280x720, 24.10 fps, 8.55 s, with AAC audio |
| Depth clip | `assets/depth.mp4`, 1280x720, 24.10 fps, 8.55 s, grayscale |
| GPU | WebGL 2 with a WebGL 1 fallback path |
| Verified | headless Chrome, 1600x900, 60 fps, see `evidence/verification.json` |

## Import into Wallpaper Engine

Either method works:

1. **Editor:** Wallpaper Engine, then **Create Wallpaper**, choose *Web*, then
   **Open wallpaper** and select this folder's `index.html`.
2. **Drag and drop:** drag the whole `video-wallpaper` folder onto the Wallpaper
   Engine window and confirm the import. `project.json` is picked up
   automatically.

After import, open the wallpaper's properties panel to tune every setting live.
Nothing needs re-importing when you change a slider.

> If you move files around, keep the `assets/` and `js/` folders beside
> `index.html`. All paths are relative.

## What it does

**Depth parallax.** Two video textures are uploaded per frame: colour and
depth. The fragment shader reads depth per pixel, converts it to a
signed offset around mid-depth, and warps the colour sample accordingly. A
margin of `parallax/2` is pre-shrunk from the frame so warped samples can never
cross the image border, which is why there are no smeared edges. The pointer is
eased with a frame-rate independent exponential, so motion stays smooth at any
refresh rate.

**Audio reactivity.** `window.wallpaperRegisterAudioListener` supplies a
spectrum. Bands are averaged into bass (bins 0-8), mid (8-48) and high (48-128)
of a 128-bin layout. Bass drives a zoom pulse and a short transient burst, mid
drives the glow gain, high drives glow radius, particle brightness and a subtle
chromatic shimmer. Values are normalised whether the host sends 0..1 floats or
0..255 integers. Envelopes use fast attack and slow release so hits feel snappy
without flicker.

**Standalone fallback.** In a plain browser there is no Wallpaper Engine audio
and no wallpaper pointer feed. The page detects that within 1.5 s and switches
to a synthetic 88 BPM envelope, and an idle auto-pan takes over after 4 s
without pointer movement. This is what the verification harness exercises.

**Extras.** GPU dust/bokeh particles (drift, parallax by pseudo-depth, burst on
transients), optional clock, saturation, brightness, vignette, dithering to kill
8-bit banding, and hash-based colour average of the video used to tint particles
and atmosphere.

## Properties (`project.json`)

| Property | Range | Default | Effect |
|---|---|---|---|
| `parallax` | 0..1 | 0.42 | Depth displacement strength |
| `mouseSmoothing` (`mousesmoothing` in project.json) | 0..100 | 62 | Pointer ease time constant |
| `audioSensitivity` (`audiosensitivity`) | 0..3 | 1.0 | Spectrum gain before envelope |
| `glow` | 0..2 | 0.65 | Mid-driven bloom amount |
| `particles` | bool | on | Dust layer on/off |
| `particleCount` (`particlecount`) | 0..320 | 90 | Number of point sprites |
| `clock` | bool | off | Overlay clock |
| `saturation` | 0..2 | 1.06 | Colour saturation |
| `brightness` | 0.2..2 | 1.0 | Exposure |
| `vignette` | 0..1 | 0.55 | Corner falloff |

All properties are applied live through
`window.wallpaperPropertyListener.applyUserProperties`. Wallpaper Engine lowercases
property keys when it normalizes `project.json`, so `main.js` matches incoming keys
case-insensitively.

## Regenerating the depth video

Depth comes from **Depth Anything V2 Small** (`depth-anything/Depth-Anything-V2-Small-hf`)
via `transformers`, one pass over every source frame, not a single still.

```powershell
cd C:\Users\koosh\CodeProjects\video-wallpaper
python tools\extract_depth.py --src assets\source.mp4 --outdir C:\Users\koosh\Agents\scratch\video-wallpaper --batch 4
```

The script:

1. decodes all 206 frames at source resolution;
2. runs the model per frame on CUDA (CPU works, slower);
3. normalises using **global** 1st/99th percentiles so the scale never pumps;
4. smooths temporally with a forward plus backward EMA (alpha 0.45), averaged
   to avoid lag, then applies a light spatial Gaussian to kill speckle;
5. encodes `assets/depth.mp4` at the source frame rate with H.264 High, CRF 20.

Depth is 1 = near, 0 = far. Requires `torch`, `opencv-python`, `transformers`,
`pillow`, and an `ffmpeg` binary (the path is set at the top of the script).

## Verify

```powershell
node tools\verify.js
```

Playwright drives the installed Chrome **headless with a throwaway profile**
(fresh temporary user-data-dir, the personal browser profile is never touched),
loads the wallpaper over `file://` exactly as the engine does, and asserts:
depth video decodes and stays in sync, the render loop advances, synthetic audio
rises, the 128-bin listener path sets bass, pointer easing tracks the mouse, live
property changes take effect, and the framebuffer is not blank. Screenshots and
`evidence/verification.json` are written to `evidence/`.

Set `PW_CORE` if `playwright-core` lives elsewhere, and `WP_W` / `WP_H` for other
resolutions.

## Layout

```
index.html            markup, canvas, clock, loader
js/main.js            WebGL engine, shaders, audio, properties
project.json          Wallpaper Engine project and properties
preview.jpg           workshop thumbnail
assets/source.mp4     original clip (untouched copy)
assets/depth.mp4      generated depth clip
tools/extract_depth.py  depth pipeline
tools/verify.js       headless verification
evidence/             verification JSON and screenshots
```

## Notes

- The engine must allow local file access to upload video frames into WebGL;
  Wallpaper Engine enables this by default, and the verifier passes
  `--allow-file-access-from-files`.
- Colour and depth play muted and looped. Only the engine's audio capture drives
  the visuals, so nothing is double-played.
- The source clip is 8.55 s. Loop seams are softened by the vignette and the
  slow depth easing; if the cut bothers you, extend the clip and rerun the
  depth script.
