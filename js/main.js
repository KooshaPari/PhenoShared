/*
 * Neon Drift - depth-parallax web wallpaper for Wallpaper Engine.
 *
 * Layers:
 *   1. video texture  (assets/source.mp4)
 *   2. depth texture  (assets/depth.mp4, Depth Anything V2 Small, temporally smoothed)
 *   3. GPU dust/bokeh particles
 * Post: glow, saturation, brightness, vignette, beat pulse, dithering.
 *
 * Runs standalone in any browser: synthetic audio and an auto-panning mouse
 * replace the Wallpaper Engine audio stream and pointer when unavailable.
 */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Defaults and live properties                                        */
  /* ------------------------------------------------------------------ */

  var DEFAULTS = {
    parallax: 0.42,
    mouseSmoothing: 62,
    audioSensitivity: 1.0,
    glow: 0.65,
    particles: true,
    particleCount: 90,
    clock: false,
    saturation: 1.06,
    brightness: 1.0,
    vignette: 0.55
  };

  var props = Object.assign({}, DEFAULTS);
  var pendingProps = [];

  /*
   * Wallpaper Engine lowercases property keys when it normalizes project.json,
   * so incoming keys may arrive as "mousesmoothing" rather than
   * "mouseSmoothing". Map case-insensitively back to the canonical names.
   */
  var KEYMAP = {};
  (function () {
    for (var k in DEFAULTS) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) KEYMAP[k.toLowerCase()] = k;
    }
  })();

  function coerce(key, v) {
    var d = DEFAULTS[key];
    if (typeof d === "boolean") return !!v;
    var n = Number(v);
    if (!isFinite(n)) return d;
    return n;
  }

  function applyProps(incoming) {
    if (!incoming) return;
    for (var k in incoming) {
      if (!Object.prototype.hasOwnProperty.call(incoming, k)) continue;
      var key = KEYMAP[String(k).toLowerCase()];
      if (!key) continue;
      var item = incoming[k];
      var raw = (item && typeof item === "object" && "value" in item) ? item.value : item;
      if (raw === undefined || raw === null) continue;
      props[key] = coerce(key, raw);
    }
    onPropsChanged();
  }

  /*
   * Wallpaper Engine calls this once at load and again whenever the user edits
   * a property, so every setting applies live with no reload.
   */
  window.wallpaperPropertyListener = {
    applyUserProperties: function (properties) {
      pendingProps.push(properties);
      applyProps(properties);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Shaders                                                             */
  /* ------------------------------------------------------------------ */

  var VERT_QUAD = [
    "attribute vec2 aPos;",
    "varying vec2 vUv;",
    "void main(){",
    "  vUv = aPos * 0.5 + 0.5;",
    "  gl_Position = vec4(aPos, 0.0, 1.0);",
    "}"
  ].join("\n");

  var FRAG_SCENE = [
    "precision highp float;",
    "varying vec2 vUv;",
    "uniform sampler2D uVideo;",
    "uniform sampler2D uDepth;",
    "uniform vec2  uMouse;",     // eased, -1..1
    "uniform vec2  uRes;",
    "uniform float uParallax;",  // uv shift scale
    "uniform float uTime;",
    "uniform float uBass;",
    "uniform float uMid;",
    "uniform float uHigh;",
    "uniform float uGlow;",
    "uniform float uSat;",
    "uniform float uBright;",
    "uniform float uVignette;",
    "uniform float uPulse;",
    "uniform vec3  uAvg;",
    "",
    "vec3 tap(vec2 uv){",
    "  return texture2D(uVideo, clamp(uv, vec2(0.001), vec2(0.999))).rgb;",
    "}",
    "float hash(vec2 p){",
    "  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);",
    "}",
    "",
    "void main(){",
    "  float aspect = uRes.x / max(uRes.y, 1.0);",
    "",
    "  // depth: 1 = near, 0 = far",
    "  float d = texture2D(uDepth, vUv).r;",
    "  float dz = d - 0.5;",
    "",
    "  // Reserve a margin so depth-shifted samples never leave the frame.",
    "  float m = uParallax * 0.5 + 0.0015;",
    "  float scale = (1.0 - 2.0 * m) * (1.0 - uPulse * 0.015);",
    "",
    "  vec2 base = (vUv - 0.5) * scale + 0.5;",
    "  vec2 shift = vec2(uMouse.x / aspect, uMouse.y) * uParallax * dz * 1.7;",
    "  shift = clamp(shift, vec2(-m * 0.92), vec2(m * 0.92));",
    "  vec2 src = base + shift;",
    "",
    "  vec3 col = tap(src);",
    "",
    "  // Cheap blurred tap used for audio-driven glow.",
    "  float radius = (1.4 + uHigh * 3.2) / uRes.y;",
    "  vec3 g = tap(src + vec2(radius, 0.0))",
    "         + tap(src - vec2(radius, 0.0))",
    "         + tap(src + vec2(0.0, radius))",
    "         + tap(src - vec2(0.0, radius));",
    "  g *= 0.25;",
    "  float gLum = dot(g, vec3(0.299, 0.587, 0.114));",
    "  g *= smoothstep(0.40, 1.0, gLum);",
    "  float glowAmt = uGlow * (0.30 + uMid * 1.7) * (0.5 + 0.5 * d);",
    "  col += g * glowAmt;",
    "",
    "  // High-band chromatic shimmer. Squared so quiet passages stay clean.",
    "  float ca = uHigh * uHigh * 0.0011 * (1.0 + uBass);",
    "  if (ca > 0.00012) {",
    "    col.r = tap(src + vec2(ca, 0.0)).r;",
    "    col.b = tap(src - vec2(ca, 0.0)).b;",
    "  }",
    "",
    "  // Grade.",
    "  col *= uBright * (1.0 + uBass * 0.07);",
    "  float lum = dot(col, vec3(0.299, 0.587, 0.114));",
    "  col = mix(vec3(lum), col, uSat);",
    "  col += uAvg * 0.045 * (1.0 - d);",
    "",
    "  // Vignette in aspect-corrected space.",
    "  vec2 vc = (vUv - 0.5) * vec2(aspect, 1.0) * 0.8;",
    "  float vig = smoothstep(1.02, 0.22, length(vc));",
    "  col *= mix(1.0, vig, uVignette);",
    "",
    "  // Dither to kill 8-bit banding in dark gradients.",
    "  col += (hash(vUv * uRes + uTime) - 0.5) * (1.0 / 255.0);",
    "",
    "  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);",
    "}"
  ].join("\n");

  var VERT_PART = [
    "precision highp float;",
    "attribute vec2 aPos;",
    "attribute vec3 aSeed;",
    "uniform float uTime;",
    "uniform float uBass;",
    "uniform float uHigh;",
    "uniform float uBurst;",
    "uniform float uParallax;",
    "uniform float uDpr;",
    "uniform vec2  uMouse;",
    "varying float vAlpha;",
    "varying vec3  vTint;",
    "void main(){",
    "  float t = uTime * (0.010 + aSeed.z * 0.028);",
    "  vec2 p = aPos;",
    "  p.y = fract(p.y - t);",
    "  p.x = fract(p.x + sin(uTime * 0.13 + aSeed.x * 6.2831) * 0.010);",
    "  p += uMouse * (0.006 + aSeed.y * 0.020) * uParallax * 8.0 * (0.3 + aSeed.z);",
    "  vec2 dir = normalize(aPos - vec2(0.5, 0.42) + vec2(1e-4));",
    "  p += dir * uBurst * (0.04 + aSeed.y * 0.11);",
    "  p = fract(p);",
    "  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);",
    "  float size = 1.4 + aSeed.y * aSeed.y * 9.0;",
    "  gl_PointSize = size * (1.0 + uBass * 0.55 + uHigh * 0.3) * uDpr;",
    "  vAlpha = (0.16 + aSeed.y * 0.55) * (0.55 + uBass * 0.85 + uHigh * 0.5);",
    "  vTint = mix(vec3(1.0), vec3(0.74, 0.86, 1.0), aSeed.z);",
    "}"
  ].join("\n");

  var FRAG_PART = [
    "precision mediump float;",
    "varying float vAlpha;",
    "varying vec3  vTint;",
    "uniform vec3  uAvg;",
    "void main(){",
    "  vec2 c = gl_PointCoord - 0.5;",
    "  float r = length(c);",
    "  if (r > 0.5) discard;",
    "  float a = smoothstep(0.5, 0.04, r);",
    "  a = pow(a, 1.55);",
    "  // Bokeh-ish falloff with a faint bright core.",
    "  a *= 0.7 + 0.3 * smoothstep(0.22, 0.0, r);",
    "  vec3 col = mix(uAvg * 1.55 + 0.07, vec3(1.0), 0.34) * vTint;",
    "  gl_FragColor = vec4(col, a * vAlpha);",
    "}"
  ].join("\n");

  /* ------------------------------------------------------------------ */
  /* DOM and GL bootstrap                                                */
  /* ------------------------------------------------------------------ */

  var canvas = document.getElementById("gl");
  var vSrc = document.getElementById("vSrc");
  var vDepth = document.getElementById("vDepth");
  var clockEl = document.getElementById("clock");
  var clockTimeEl = clockEl.querySelector(".time");
  var clockDateEl = clockEl.querySelector(".date");
  var loaderEl = document.getElementById("loader");
  var diagEl = document.getElementById("diag");

  var glOpts = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true
  };
  var gl = canvas.getContext("webgl2", glOpts) || canvas.getContext("webgl", glOpts);
  if (!gl) {
    loaderEl.textContent = "WebGL unavailable on this device.";
    return;
  }
  var isGL2 = typeof WebGL2RenderingContext !== "undefined" &&
    gl instanceof WebGL2RenderingContext;

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(s);
      console.error("[wallpaper] shader compile failed:\n" + log + "\n" + src);
      throw new Error("shader compile failed: " + log);
    }
    return s;
  }

  function program(vs, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error("program link failed: " + gl.getProgramInfoLog(p));
    }
    return p;
  }

  var sceneProg = program(VERT_QUAD, FRAG_SCENE);
  var partProg = program(VERT_PART, FRAG_PART);

  function uniforms(p) {
    var out = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i);
      out[info.name] = gl.getUniformLocation(p, info.name);
    }
    return out;
  }

  var U = uniforms(sceneProg);
  var P = uniforms(partProg);

  // Fullscreen quad.
  var quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1, 1, -1, -1, 1,
    -1, 1, 1, -1, 1, 1
  ]), gl.STATIC_DRAW);
  var aQuadPos = gl.getAttribLocation(sceneProg, "aPos");

  // Particle buffers: allocated once at max count, drawn up to props.particleCount.
  var MAX_PARTICLES = 320;
  var partPos = new Float32Array(MAX_PARTICLES * 2);
  var partSeed = new Float32Array(MAX_PARTICLES * 3);
  (function seedParticles() {
    for (var i = 0; i < MAX_PARTICLES; i++) {
      partPos[i * 2] = Math.random();
      partPos[i * 2 + 1] = Math.random();
      partSeed[i * 3] = Math.random();
      partSeed[i * 3 + 1] = Math.random();
      partSeed[i * 3 + 2] = Math.random();
    }
  })();
  var posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, partPos, gl.STATIC_DRAW);
  var seedBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
  gl.bufferData(gl.ARRAY_BUFFER, partSeed, gl.STATIC_DRAW);
  var aPartPos = gl.getAttribLocation(partProg, "aPos");
  var aPartSeed = gl.getAttribLocation(partProg, "aSeed");

  function makeTex() {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([8, 10, 16, 255]));
    return t;
  }

  var videoTex = makeTex();
  var depthTex = makeTex();

  /* ------------------------------------------------------------------ */
  /* Depth fallback (radial gradient) when depth.mp4 is missing          */
  /* ------------------------------------------------------------------ */

  var depthMode = "video";
  var depthFallbackReady = false;

  function buildFallbackDepth() {
    var w = 320, h = 180;
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    var img = ctx.createImageData(w, h);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var nx = (x / (w - 1)) * 2 - 1;
        var ny = (y / (h - 1)) * 2 - 1;
        var r = Math.min(1, Math.sqrt(nx * nx * 0.75 + ny * ny) * 0.9);
        // Brighter (nearer) toward the bottom centre, softer at the rim.
        var v = Math.max(0, Math.min(1, (1 - r) * 0.85 + (0.15 * (1 - ny)) * 0.2));
        var i = (y * w + x) * 4;
        var g8 = Math.round(v * 255);
        img.data[i] = g8; img.data[i + 1] = g8; img.data[i + 2] = g8; img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    depthFallbackReady = true;
  }

  /* ------------------------------------------------------------------ */
  /* Media load and playback sync                                        */
  /* ------------------------------------------------------------------ */

  var mediaState = { srcReady: false, depthReady: false };

  function tryStart() {
    if (!mediaState.srcReady) return;
    if (!mediaState.depthReady && depthMode === "video") return;
    var p = vSrc.play();
    if (p && p.catch) p.catch(function (e) { console.warn("[wallpaper] play:", e); });
    if (depthMode === "video") {
      var q = vDepth.play();
      if (q && q.catch) q.catch(function () {});
    }
    setTimeout(function () { loaderEl.classList.add("hidden"); }, 120);
  }

  vSrc.addEventListener("loadeddata", function () {
    mediaState.srcReady = true;
    tryStart();
  });
  vSrc.addEventListener("error", function () {
    console.error("[wallpaper] source.mp4 failed to load");
    loaderEl.textContent = "assets/source.mp4 missing";
  });

  vDepth.addEventListener("loadeddata", function () {
    mediaState.depthReady = true;
    depthMode = "video";
    tryStart();
  });
  vDepth.addEventListener("error", function () {
    console.warn("[wallpaper] depth.mp4 missing, using radial fallback depth");
    depthMode = "fallback";
    buildFallbackDepth();
    tryStart();
  });

  // If depth never negotiates a frame, degrade rather than stay blank.
  setTimeout(function () {
    if (mediaState.srcReady && !mediaState.depthReady && depthMode === "video") {
      depthMode = "fallback";
      buildFallbackDepth();
      mediaState.depthReady = true;
      tryStart();
    }
  }, 6000);

  /* ------------------------------------------------------------------ */
  /* Perceptual pointer + idle auto-pan                                  */
  /* ------------------------------------------------------------------ */

  var mouseTarget = { x: 0, y: 0 };
  var mouse = { x: 0, y: 0 };
  var lastPointerMove = -1e9;
  var now = 0;

  function setPointer(clientX, clientY) {
    var w = window.innerWidth || 1;
    var h = window.innerHeight || 1;
    mouseTarget.x = (clientX / w) * 2 - 1;
    mouseTarget.y = -((clientY / h) * 2 - 1);
    lastPointerMove = now;
  }

  window.addEventListener("mousemove", function (e) {
    setPointer(e.clientX, e.clientY);
  }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    if (e.touches && e.touches[0]) setPointer(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  /* ------------------------------------------------------------------ */
  /* Audio                                                               */
  /* ------------------------------------------------------------------ */

  var audio = {
    bass: 0, mid: 0, high: 0,
    source: "none",
    lastWallpaperCall: -1e9
  };
  var rawAudio = null;

  function normalizeAudio(arr) {
    var n = arr.length;
    if (!n) return;
    var mx = 0;
    for (var i = 0; i < n; i++) if (arr[i] > mx) mx = arr[i];
    // Some builds deliver 0..1 floats, others 0..255 integers.
    var k = mx > 1.5 ? 1 / 255 : 1;
    if (!rawAudio || rawAudio.length !== n) rawAudio = new Float32Array(n);
    for (var j = 0; j < n; j++) rawAudio[j] = arr[j] * k;
    audio.source = "wallpaper";
    audio.lastWallpaperCall = now;
  }

  function bandAvg(lo, hi) {
    if (!rawAudio) return 0;
    var n = rawAudio.length;
    var a = Math.floor((lo / 128) * n);
    var b = Math.max(a + 1, Math.ceil((hi / 128) * n));
    var s = 0, c = 0;
    for (var i = a; i < b && i < n; i++) { s += rawAudio[i]; c++; }
    return c ? s / c : 0;
  }

  if (typeof window.wallpaperRegisterAudioListener === "function") {
    window.wallpaperRegisterAudioListener(function (data) {
      if (data && data.length) normalizeAudio(data);
    });
  }

  // Synthetic fallback so the wallpaper breathes in a plain browser.
  function syntheticAudio(t) {
    var bpm = 88;
    var beat = (t * bpm / 60) % 1;
    var kick = Math.exp(-beat * 7.0);
    var offBeat = Math.exp(-Math.abs(((t * bpm / 60) % 1) - 0.5) * 9.0);
    var bass = 0.22 + kick * 0.55 + 0.05 * Math.sin(t * 1.7);
    var mid = 0.20 + 0.16 * Math.sin(t * 0.43 + 1.2) + offBeat * 0.18;
    var high = 0.16 + 0.12 * Math.sin(t * 1.31 + 2.4) * Math.sin(t * 0.27);
    return {
      bass: Math.max(0, Math.min(1, bass)),
      mid: Math.max(0, Math.min(1, mid)),
      high: Math.max(0, Math.min(1, high))
    };
  }

  var pulse = 0;
  var burst = 0;
  var prevBass = 0;

  function stepAudio(dt, t) {
    var target;
    var useWallpaper = (now - audio.lastWallpaperCall) < 1500;
    if (useWallpaper) {
      target = {
        bass: bandAvg(0, 8),
        mid: bandAvg(8, 48),
        high: bandAvg(48, 128)
      };
    } else {
      audio.source = "synthetic";
      target = syntheticAudio(t);
    }

    var sens = props.audioSensitivity;
    target.bass = Math.min(1, target.bass * sens);
    target.mid = Math.min(1, target.mid * sens);
    target.high = Math.min(1, target.high * sens);

    var attack = 1 - Math.exp(-dt * 22);
    var release = 1 - Math.exp(-dt * 5.5);
    ["bass", "mid", "high"].forEach(function (k) {
      var goal = target[k];
      var rate = goal > audio[k] ? attack : release;
      audio[k] += (goal - audio[k]) * rate;
    });

    // Transient detection drives pulse and particle burst.
    var rise = audio.bass - prevBass;
    if (rise > 0.085 && audio.bass > 0.30) {
      pulse = Math.max(pulse, Math.min(1, rise * 4.2));
      if (rise > 0.16) burst = Math.max(burst, Math.min(1, rise * 3.0));
    }
    prevBass = audio.bass;

    pulse *= Math.exp(-dt * 5.2);
    burst *= Math.exp(-dt * 2.4);
  }

  /* ------------------------------------------------------------------ */
  /* Average video colour (for particle / glow tint)                     */
  /* ------------------------------------------------------------------ */

  var avgCanvas = document.createElement("canvas");
  avgCanvas.width = 16;
  avgCanvas.height = 9;
  var avgCtx = avgCanvas.getContext("2d", { willReadFrequently: true });
  var avgColor = [0.35, 0.45, 0.6];
  var lastAvgSample = -1e9;

  function sampleAverageColor(t) {
    if (!mediaState.srcReady || vSrc.readyState < 2) return;
    if (t - lastAvgSample < 0.6) return;
    lastAvgSample = t;
    try {
      avgCtx.drawImage(vSrc, 0, 0, 16, 9);
      var d = avgCtx.getImageData(0, 0, 16, 9).data;
      var r = 0, g = 0, b = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) {
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
      if (n) {
        avgColor[0] = (r / n) / 255;
        avgColor[1] = (g / n) / 255;
        avgColor[2] = (b / n) / 255;
      }
    } catch (e) { /* tainted canvas: keep previous average */ }
  }

  /* ------------------------------------------------------------------ */
  /* Clock                                                               */
  /* ------------------------------------------------------------------ */

  var lastClockTick = -1;

  function updateClock(t) {
    if (Math.floor(t) === lastClockTick) return;
    lastClockTick = Math.floor(t);
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    clockTimeEl.textContent = hh + ":" + mm;
    clockDateEl.textContent = d.toLocaleDateString(undefined, {
      weekday: "long", month: "long", day: "numeric"
    });
  }

  /* ------------------------------------------------------------------ */
  /* Properties -> uniforms                                              */
  /* ------------------------------------------------------------------ */

  var smoothTau = 0.12;
  var lastParticleCount = -1;

  function onPropsChanged() {
    // tau 0 = snappy, 1 = very floaty
    var s = Math.max(0, Math.min(100, props.mouseSmoothing)) / 100;
    smoothTau = 0.015 + s * s * 0.85;

    if (props.clock) {
      clockEl.classList.add("visible");
      updateClock(now);
    } else {
      clockEl.classList.remove("visible");
    }

    if (props.particles) {
      var n = Math.round(Math.max(0, Math.min(MAX_PARTICLES, props.particleCount)));
      lastParticleCount = n;
    } else {
      lastParticleCount = 0;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Resize                                                              */
  /* ------------------------------------------------------------------ */

  var dpr = 1;

  function resize() {
    var w = Math.max(1, window.innerWidth || 1280);
    var h = Math.max(1, window.innerHeight || 720);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.min(Math.round(w * dpr), 2560);
    var ph = Math.round(pw * (h / w));
    canvas.width = pw;
    canvas.height = ph;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    gl.viewport(0, 0, pw, ph);
  }

  window.addEventListener("resize", resize, { passive: true });

  /* ------------------------------------------------------------------ */
  /* Texture upload                                                      */
  /* ------------------------------------------------------------------ */

  var lastSrcTime = -1;
  var lastDepthTime = -1;

  function uploadVideo(srcEl, tex, lastT) {
    if (srcEl.readyState < 2) return lastT;
    var t = srcEl.currentTime;
    if (t === lastT) return lastT;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcEl);
    } catch (e) {
      return lastT;
    }
    return t;
  }

  /* ------------------------------------------------------------------ */
  /* Render loop                                                         */
  /* ------------------------------------------------------------------ */

  var startWall = (typeof performance !== "undefined" && performance.now)
    ? performance.now() : Date.now();
  var lastFrameWall = startWall;
  var frames = 0;
  var fpsAccum = 0;
  var fpsFrames = 0;
  var fpsValue = 0;
  var paused = false;

  document.addEventListener("visibilitychange", function () {
    paused = !!document.hidden;
  });

  function frame() {
    requestAnimationFrame(frame);
    var wall = (typeof performance !== "undefined" && performance.now)
      ? performance.now() : Date.now();
    var dt = Math.min(0.1, (wall - lastFrameWall) / 1000);
    lastFrameWall = wall;
    now = (wall - startWall) / 1000;

    stepAudio(dt, now);
    if (paused) return;

    // Eased pointer with idle auto-pan blended in.
    var idleFor = now - lastPointerMove;
    var autoW = Math.max(0, Math.min(1, (idleFor - 4.0) / 4.0));
    var ax = Math.sin(now * 0.21) * 0.32 + Math.sin(now * 0.077 + 1.3) * 0.18;
    var ay = Math.cos(now * 0.17 + 0.7) * 0.24 + Math.sin(now * 0.053) * 0.12;
    var tx = mouseTarget.x * (1 - autoW) + ax * autoW;
    var ty = mouseTarget.y * (1 - autoW) + ay * autoW;
    var k = 1 - Math.exp(-dt / Math.max(0.008, smoothTau));
    mouse.x += (tx - mouse.x) * k;
    mouse.y += (ty - mouse.y) * k;

    // Keep the depth stream locked to the colour stream.
    if (depthMode === "video" && mediaState.depthReady &&
        vSrc.readyState >= 2 && vDepth.readyState >= 2) {
      var drift = Math.abs(vSrc.currentTime - vDepth.currentTime);
      if (drift > 0.14) vDepth.currentTime = vSrc.currentTime;
      if (vSrc.paused && !paused) vSrc.play();
      if (vDepth.paused && !paused) vDepth.play();
    }

    lastSrcTime = uploadVideo(vSrc, videoTex, lastSrcTime);
    if (depthMode === "video") {
      lastDepthTime = uploadVideo(vDepth, depthTex, lastDepthTime);
    }
    sampleAverageColor(now);
    if (props.clock) updateClock(now);

    var w = canvas.width, h = canvas.height;

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(0.02, 0.028, 0.047, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Scene pass.
    gl.useProgram(sceneProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(aQuadPos);
    gl.vertexAttribPointer(aQuadPos, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, videoTex);
    gl.uniform1i(U.uVideo, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.uniform1i(U.uDepth, 1);

    gl.uniform2f(U.uMouse, mouse.x, mouse.y);
    gl.uniform2f(U.uRes, w, h);
    gl.uniform1f(U.uParallax, 0.075 * props.parallax + 0.004);
    gl.uniform1f(U.uTime, now);
    gl.uniform1f(U.uBass, audio.bass);
    gl.uniform1f(U.uMid, audio.mid);
    gl.uniform1f(U.uHigh, audio.high);
    gl.uniform1f(U.uGlow, props.glow);
    gl.uniform1f(U.uSat, props.saturation);
    gl.uniform1f(U.uBright, props.brightness);
    gl.uniform1f(U.uVignette, props.vignette);
    gl.uniform1f(U.uPulse, pulse);
    gl.uniform3f(U.uAvg, avgColor[0], avgColor[1], avgColor[2]);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Particle pass.
    var pcount = props.particles ? Math.round(Math.max(0, Math.min(MAX_PARTICLES, props.particleCount))) : 0;
    if (pcount > 0) {
      gl.useProgram(partProg);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.enableVertexAttribArray(aPartPos);
      gl.vertexAttribPointer(aPartPos, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
      gl.enableVertexAttribArray(aPartSeed);
      gl.vertexAttribPointer(aPartSeed, 3, gl.FLOAT, false, 0, 0);

      gl.uniform1f(P.uTime, now);
      gl.uniform1f(P.uBass, audio.bass);
      gl.uniform1f(P.uHigh, audio.high);
      gl.uniform1f(P.uBurst, burst);
      gl.uniform1f(P.uParallax, props.parallax);
      gl.uniform1f(P.uDpr, dpr);
      gl.uniform2f(P.uMouse, mouse.x, mouse.y);
      gl.uniform3f(P.uAvg, avgColor[0], avgColor[1], avgColor[2]);

      gl.drawArrays(gl.POINTS, 0, pcount);
      gl.disable(gl.BLEND);
    }

    frames++;
    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 0.5) {
      fpsValue = fpsFrames / fpsAccum;
      fpsAccum = 0;
      fpsFrames = 0;
      if (diagEl.classList.contains("on")) {
        diagEl.textContent =
          "fps " + fpsValue.toFixed(1) +
          "\ndepth " + depthMode +
          "\naudio " + audio.source +
          "\ngl " + (isGL2 ? "webgl2" : "webgl1") +
          "\nbass " + audio.bass.toFixed(2) +
          " mid " + audio.mid.toFixed(2) +
          " high " + audio.high.toFixed(2);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  // Test / debugging surface. Playwright asserts against this.
  window.__wp = {
    get frames() { return frames; },
    get fps() { return fpsValue; },
    get depthMode() { return depthMode; },
    get audioSource() { return audio.source; },
    get props() { return Object.assign({}, props); },
    get audioLevels() { return { bass: audio.bass, mid: audio.mid, high: audio.high }; },
    get mouse() { return { x: mouse.x, y: mouse.y }; },
    get ready() { return mediaState.srcReady && mediaState.depthReady; },
    get glVersion() { return isGL2 ? "webgl2" : "webgl1"; },
    showDiag: function () { diagEl.classList.add("on"); },
    setProps: function (p) { applyProps(p); }
  };

  resize();
  onPropsChanged();
  // Drain anything Wallpaper Engine set before main.js finished loading.
  while (pendingProps.length) applyProps(pendingProps.shift());
  if (!props.clock) clockEl.classList.remove("visible");

  // Expose a stable audio hook for local testing with a fake spectrum.
  window.__wpFeedAudio = function (arr) { normalizeAudio(arr); };

  requestAnimationFrame(frame);
})();
