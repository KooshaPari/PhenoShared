# Pose Roulette — device intelligence architecture

Updated: 2026-09-29

## Goal
Use traditional vision for pixels/joints, deterministic geometry for canonical truth, and optional on-device foundation models for semantic interpretation. A language model can explain or classify the pose; it must not silently redefine the reference, invent joints, or turn a bad mask into a passing score.

## Layer 1 — perception (authoritative measurements)
- iOS: Vision person segmentation + 2D/3D human body pose; Core ML/Core AI for custom specialist models where justified.
- Android: ML Kit / MediaPipe for pose and person/subject segmentation; LiteRT for custom specialist models.
- Web: MediaPipe pose + local ONNX matte, with person-centric crop and adaptive preconditioning.

Outputs: person mask, body joints, confidences, world/3D landmarks where available, connected components, body bounds.

## Layer 2 — human-shape validation / noise control
Candidate masks are checked against the skeleton and against plausible human geometry:
- mask coverage and bounding box
- torso/core joint containment
- limb/joint support
- disconnected islands and background noise
- consistency between person component and the chosen body

Small disconnected components that have no plausible connection to visible human landmarks are discarded. Low-confidence masks trigger an enhanced crop/contrast/sharpen retry rather than being accepted merely because a model produced output.

## Layer 3 — canonical pose semantics
A deterministic pose descriptor is generated from measured joints:
- posture family: upright / leaning / reclining
- arm family: compact / spread / hands-near-head, etc.
- leg family: narrow / neutral / wide / crossed
- critical joints
- joint angles and span ratios
- allowed adaptation envelope / degrees of freedom

This descriptor is canonical and versioned with the reference.

## Layer 4 — optional foundation-model semantic interpreter
Use only during reference preprocessing or explicit analysis, not every camera frame.

The model receives structured geometry (and, where useful and allowed, the reference image) and produces structured fields such as:
- concise pose description
- pose-family label
- which joints are semantically defining
- which differences are likely camera/framing versus body configuration
- suggested tolerance priorities
- ambiguity / occlusion notes

The result is advisory. Hard limits cap any model-proposed tolerance.

### Apple path
- Foundation Models framework: on-device Apple Intelligence model and supported dynamic profiles.
- Vision remains the measurement layer.
- Core ML/Core AI can host specialist models locally.
- App Intents can expose Pose Roulette actions to Siri/Apple Intelligence.

Important: a user's ChatGPT account connected to Apple Intelligence is a user-facing Siri/Writing Tools integration. Pose Roulette must not assume it can silently use that account/subscription as an in-app GPT API credential. If a future in-app OpenAI provider is added, it needs an explicit supported authorization/integration path and consent.

### Android path
- Gemini Nano through Android AICore / ML Kit GenAI Prompt API can provide optional on-device semantic interpretation on supported devices.
- Device/model availability is checked at runtime; versions vary by device.
- GenAI inference is foreground-bound and quota-limited, so it cannot be a prerequisite for camera capture or preprocessing completion.

## Layer 5 — bounded adaptive guide
The live guide may deform within the canonical pose's freedom envelope after a same-family match. The app tracks separately:
1. canonical error
2. adaptation magnitude
3. residual alignment error

A language model may help describe the freedom envelope, but deterministic clamps enforce it.

## v4.7 web preprocessing changes
- quick segmentation no longer waits for the body-pose worker
- detail segmentation receives a person-centric ROI when landmarks are available
- suspicious masks get one bounded enhanced retry
- enhanced retry uses superscaling, bounded local contrast/brightness normalization, mild desaturation, and restrained unsharp masking
- mask components are pruned using connectedness plus body-joint support
- mask confidence is scored from coverage + body/core support
- deterministic pose-family / DOF metadata is cached with each reference
- explicit time budgets prevent the old 34%/72% indefinite states from being treated as progress
