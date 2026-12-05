/*
 * Headless verification for the wallpaper.
 *
 * Uses Playwright with the installed Chrome binary and an isolated, throwaway
 * browser profile (Playwright creates a fresh temporary user-data-dir per
 * launch, so the user's real profile and sessions are never touched).
 *
 * Checks:
 *   - page loads over file:// (the same scheme Wallpaper Engine uses)
 *   - video + depth video both decode, depth mode is "video"
 *   - the render loop advances frames and reports a plausible fps
 *   - synthetic audio drives bass/mid/high in a plain browser
 *   - the Wallpaper Engine audio listener path works when fed a 128-bin array
 *   - pointer parallax responds to mouse movement
 *   - live property changes (clock, particles, brightness) apply at runtime
 *
 * Writes evidence/standalone-<w>x<h>.png and evidence/verification.json
 *
 * Usage: node tools/verify.js
 */
"use strict";

const path = require("path");
const fs = require("fs");

const PW = process.env.PW_CORE || path.resolve(
  process.env.USERPROFILE || "C:\\Users\\koosh",
  "Agents", "scratch", "pw", "node_modules", "playwright-core"
);

let chromium;
try {
  ({ chromium } = require(PW));
} catch (e) {
  try {
    ({ chromium } = require("playwright-core"));
  } catch (e2) {
    console.error("playwright-core not found. Set PW_CORE to its module directory.");
    process.exit(2);
  }
}

const ROOT = path.resolve(__dirname, "..");
const EVIDENCE = path.join(ROOT, "evidence");
const W = Number(process.env.WP_W || 1600);
const H = Number(process.env.WP_H || 900);

function log(...a) { console.log("[verify]", ...a); }

(async () => {
  fs.mkdirSync(EVIDENCE, { recursive: true });

  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--allow-file-access-from-files",
      "--autoplay-policy=no-user-gesture-required",
      "--enable-unsafe-swiftshader",
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check"
    ]
  });

  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();

  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    log("console." + m.type() + ":", m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

  const url = "file:///" + path.join(ROOT, "index.html").replace(/\\/g, "/");
  log("loading", url);
  await page.goto(url, { waitUntil: "load", timeout: 60000 });

  await page.waitForFunction(() => window.__wp && window.__wp.ready, null, { timeout: 45000 });
  log("media ready");

  // Let real playback, audio synthesis and easing run.
  await page.waitForTimeout(2600);

  const s1 = await page.evaluate(() => ({
    frames: window.__wp.frames,
    fps: window.__wp.fps,
    depthMode: window.__wp.depthMode,
    audioSource: window.__wp.audioSource,
    glVersion: window.__wp.glVersion,
    audio: window.__wp.audioLevels,
    props: window.__wp.props,
    videoTime: document.getElementById("vSrc").currentTime,
    depthTime: document.getElementById("vDepth").currentTime,
    videoSize: [document.getElementById("vSrc").videoWidth, document.getElementById("vSrc").videoHeight],
    depthSize: [document.getElementById("vDepth").videoWidth, document.getElementById("vDepth").videoHeight]
  }));
  log("state", JSON.stringify(s1));

  // Pointer parallax: move the pointer and confirm the eased value tracks it.
  await page.mouse.move(W * 0.82, H * 0.24);
  await page.waitForTimeout(700);
  const mouseAfter = await page.evaluate(() => window.__wp.mouse);
  log("eased mouse", JSON.stringify(mouseAfter));

  // Screenshot 1: default look.
  const shot1 = path.join(EVIDENCE, `standalone-${W}x${H}.png`);
  await page.screenshot({ path: shot1 });

  // Wallpaper Engine audio path: feed a 128-bin spectrum.
  const audioCheck = await page.evaluate(async () => {
    const bins = new Array(128).fill(0);
    for (let i = 0; i < 8; i++) bins[i] = 0.95;
    for (let i = 8; i < 48; i++) bins[i] = 0.5;
    for (let i = 48; i < 128; i++) bins[i] = 0.3;
    const before = window.__wp.audioLevels.bass;
    const t0 = performance.now();
    const timer = setInterval(() => window.__wpFeedAudio(bins), 16);
    await new Promise((r) => setTimeout(r, 900));
    clearInterval(timer);
    return {
      before,
      after: window.__wp.audioLevels,
      source: window.__wp.audioSource,
      elapsedMs: Math.round(performance.now() - t0)
    };
  });
  log("audio via listener", JSON.stringify(audioCheck));

  // Live property application, exactly as Wallpaper Engine calls it.
  const propCheck = await page.evaluate(async () => {
    window.wallpaperPropertyListener.applyUserProperties({
      clock: { value: true },
      brightness: { value: 1.18 },
      saturation: { value: 1.3 },
      particles: { value: true },
      particleCount: { value: 200 },
      parallax: { value: 0.8 }
    });
    await new Promise((r) => setTimeout(r, 1200));
    const clockVisible = document.getElementById("clock").classList.contains("visible");
    const clockText = document.querySelector("#clock .time").textContent;
    return { clockVisible, clockText, props: window.__wp.props };
  });
  log("properties", JSON.stringify(propCheck));

  // Screenshot 2: clock on, high brightness/parallax, boosted audio.
  const audioBurst = page.evaluate(() => {
    const bins = new Array(128).fill(0);
    for (let i = 0; i < 10; i++) bins[i] = 1.0;
    for (let i = 10; i < 60; i++) bins[i] = 0.7;
    for (let i = 60; i < 128; i++) bins[i] = 0.55;
    window.__wpFeedAudio(bins);
  });
  await audioBurst;
  await page.waitForTimeout(450);
  const shot2 = path.join(EVIDENCE, `standalone-${W}x${H}-clock.png`);
  await page.screenshot({ path: shot2 });

  // Wallpaper Engine lowercases property keys when it normalizes project.json.
  // Apply the same values with lowercase keys and confirm they still land.
  const lowerCheck = await page.evaluate(async () => {
    window.wallpaperPropertyListener.applyUserProperties({
      mousesmoothing: { value: 20 },
      audiosensitivity: { value: 2 },
      particlecount: { value: 150 },
      parallax: { value: 0.55 }
    });
    await new Promise((r) => setTimeout(r, 200));
    return { props: window.__wp.props };
  });
  log("lowercase keys", JSON.stringify(lowerCheck));

  // Canvas is not a blank frame: check luminance spread of rendered pixels.
  const pixels = await page.evaluate(() => {
    const c = document.getElementById("gl");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    const w = 48, h = 27;
    // Read a small region scaled from the centre of the framebuffer.
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(
      Math.floor(c.width / 2 - w / 2), Math.floor(c.height / 2 - h / 2),
      w, h, gl.RGBA, gl.UNSIGNED_BYTE, px
    );
    let min = 255, max = 0, sum = 0, n = 0;
    for (let i = 0; i < px.length; i += 4) {
      const l = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
      if (l < min) min = l;
      if (l > max) max = l;
      sum += l; n++;
    }
    return { min: Math.round(min), max: Math.round(max), mean: Math.round(sum / n) };
  });
  log("framebuffer", JSON.stringify(pixels));

  const s2 = await page.evaluate(() => ({
    frames: window.__wp.frames,
    fps: window.__wp.fps,
    audio: window.__wp.audioLevels
  }));

  const results = {
    when: new Date().toISOString(),
    url,
    viewport: [W, H],
    browser: "chrome (playwright, isolated temp profile, headless)",
    state: s1,
    easedMouse: mouseAfter,
    audioViaListener: audioCheck,
    properties: propCheck,
    lowercaseKeys: lowerCheck,
    framebuffer: pixels,
    final: s2,
    consoleErrors: errors,
    screenshots: [shot1, shot2],
    pass: {
      depthVideo: s1.depthMode === "video",
      depthFrames: s1.depthSize[0] > 0 && s1.depthSize[1] > 0,
      videoDecoded: s1.videoSize[0] === 1280 && s1.videoSize[1] === 720,
      renderLoop: s1.frames > 60,
      syntheticAudio: s1.audioSource === "synthetic" && s1.audio.bass > 0.2,
      wallpaperAudioPath: audioCheck.source === "wallpaper" && audioCheck.after.bass > 0.4,
      parallaxTracksPointer: mouseAfter.x > 0.35,
      liveProperties: propCheck.clockVisible && propCheck.props.brightness > 1.1,
      lowercasePropertyKeys:
        lowerCheck.props.mouseSmoothing === 20 &&
        lowerCheck.props.audioSensitivity === 2 &&
        lowerCheck.props.particleCount === 150 &&
        Math.abs(lowerCheck.props.parallax - 0.55) < 1e-6,
      notBlank: pixels.max - pixels.min > 12,
      depthSynced: Math.abs(s1.videoTime - s1.depthTime) < 0.2,
      noConsoleErrors: errors.length === 0
    }
  };
  results.allPassed = Object.values(results.pass).every(Boolean);

  fs.writeFileSync(path.join(EVIDENCE, "verification.json"), JSON.stringify(results, null, 2));
  log("pass:", JSON.stringify(results.pass));
  log(results.allPassed ? "ALL CHECKS PASSED" : "CHECKS FAILED");

  await browser.close();
  process.exit(results.allPassed ? 0 : 1);
})().catch((e) => {
  console.error("[verify] fatal:", e);
  process.exit(3);
});
