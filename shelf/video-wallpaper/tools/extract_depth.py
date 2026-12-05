"""
Extract a per-frame, temporally smoothed grayscale depth video from the source
clip using Depth Anything V2 (Small) via transformers.

Output: <scratch>/depth_frames/*.png  and  assets/depth.mp4

Usage:
  python tools/extract_depth.py --src assets/source.mp4 --outdir <scratch> [--batch 4]
"""
import argparse
import os
import subprocess
import sys

import cv2
import numpy as np
import torch
from PIL import Image

MODEL_ID = "depth-anything/Depth-Anything-V2-Small-hf"
FFMPEG = r"c:\program files\imagemagick-7.1.0-q16-hdri\ffmpeg.exe"


def read_frames(path):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    frames = []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frames.append(frame)
    cap.release()
    return frames, fps


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--outdir", required=True)
    ap.add_argument("--batch", type=int, default=4)
    args = ap.parse_args()

    from transformers import AutoImageProcessor, AutoModelForDepthEstimation

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"[depth] device={device}")
    processor = AutoImageProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForDepthEstimation.from_pretrained(MODEL_ID).to(device).eval()
    print("[depth] model loaded")

    frames, fps = read_frames(args.src)
    h, w = frames[0].shape[:2]
    nframes = len(frames)
    duration = nframes / fps
    print(f"[depth] {nframes} frames {w}x{h} @ {fps:.4f} fps, {duration:.3f}s")

    os.makedirs(args.outdir, exist_ok=True)

    # Pass 1: raw inverse-depth maps (higher = closer) at source resolution.
    raw = np.empty((nframes, h, w), dtype=np.float32)
    for start in range(0, nframes, args.batch):
        chunk = frames[start : start + args.batch]
        rgb = [Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2RGB)) for f in chunk]
        inputs = processor(images=rgb, return_tensors="pt").to(device)
        with torch.inference_mode():
            out = model(**inputs).predicted_depth  # (B, h', w')
        preds = torch.nn.functional.interpolate(
            out.unsqueeze(1), size=(h, w), mode="bicubic", align_corners=False
        ).squeeze(1)
        preds = preds.float().cpu().numpy()
        for i, p in enumerate(preds):
            raw[start + i] = p
        print(f"[depth] pass1 {min(start + args.batch, nframes)}/{nframes}", flush=True)

    # Global (per-video) percentile normalization -> stable scale, no flicker.
    lo = float(np.percentile(raw, 1.0))
    hi = float(np.percentile(raw, 99.0))
    if hi <= lo:
        hi = lo + 1e-6
    norm = np.clip((raw - lo) / (hi - lo), 0.0, 1.0)  # 0 far, 1 near

    # Pass 2: temporal smoothing, forward then backward EMA, averaged.
    alpha = 0.45
    fwd = np.empty_like(norm)
    fwd[0] = norm[0]
    for i in range(1, nframes):
        fwd[i] = alpha * norm[i] + (1.0 - alpha) * fwd[i - 1]
    bwd = np.empty_like(norm)
    bwd[-1] = norm[-1]
    for i in range(nframes - 2, -1, -1):
        bwd[i] = alpha * norm[i] + (1.0 - alpha) * bwd[i + 1]
    smooth = 0.5 * (fwd + bwd)

    # Mild spatial blur to remove speckle noise on flat regions.
    smooth = np.stack([cv2.GaussianBlur(s, (0, 0), 1.2) for s in smooth])

    frames_dir = os.path.join(args.outdir, "depth_frames")
    os.makedirs(frames_dir, exist_ok=True)
    for i, s in enumerate(smooth):
        img = (np.clip(s, 0, 1) * 255.0).round().astype(np.uint8)
        cv2.imwrite(os.path.join(frames_dir, f"{i:05d}.png"), img)

    out_mp4 = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "depth.mp4"
    )
    cmd = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-framerate", f"{fps:.6f}",
        "-i", os.path.join(frames_dir, "%05d.png"),
        "-c:v", "libx264", "-preset", "slow", "-crf", "20",
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart",
        "-an", out_mp4,
    ]
    print("[depth] encoding:", " ".join(cmd))
    subprocess.run(cmd, check=True)
    print(f"[depth] wrote {out_mp4}")


if __name__ == "__main__":
    main()
