# Device intelligence architecture

## Authority stack
1. Vision / ML Kit / MediaPipe / specialist models measure pixels, masks and joints.
2. Deterministic geometry owns canonical pose truth, pose family and freedom limits.
3. Optional on-device foundation models explain/label the pose and suggest which joints matter.
4. Foundation-model output is advisory and cannot invent joints, rewrite the canonical pose, or inflate a bad match.

## Apple
- Vision: person segmentation + 2D/3D human-body pose.
- Core ML / Core AI: specialist local models when native Vision is insufficient.
- Foundation Models: optional semantic interpreter for structured pose descriptions and ambiguity notes.
- App Intents: expose Pose Roulette actions to Siri / Apple Intelligence.

The ChatGPT account that a user connects to Apple Intelligence is a Siri/Writing Tools integration, not an implicit API credential that Pose Roulette can silently consume. Any direct OpenAI provider path must use a supported explicit integration and user consent.

## Android
- ML Kit / MediaPipe: authoritative pose and segmentation.
- LiteRT: specialist custom models.
- Gemini Nano / AICore via ML Kit GenAI Prompt API: optional on-device semantic pose interpreter on supported devices.
- Device support, quota and foreground availability are runtime capabilities, not assumptions.

## Human-shape / noise checks
Candidate masks are validated using:
- foreground coverage and body bounds
- shoulder/hip/core containment
- visible-joint support
- connected-component dominance
- small-island rejection unless a body joint plausibly supports that fragment
- same-person agreement between chosen skeleton and selected mask

Low-confidence masks trigger one bounded enhanced preprocessing retry rather than being accepted just because inference returned a tensor.

## Adaptive preconditioning
For difficult references, the segmentation input may use:
- person-centric crop
- superscaling to model input size
- bounded contrast / brightness normalization
- mild desaturation
- restrained denoise / unsharp preprocessing
- edge-aware post-refinement

Original reference bytes are never modified.

## Semantic pose profile
Reference preprocessing stores:
- posture family (upright / leaning / reclining)
- arm family
- leg family
- critical joints
- joint angles / span ratios
- degrees-of-freedom envelope

This profile feeds the bounded adaptive guide and can also be given to an on-device SLM for a richer description.

## Bounded adaptive guide
Track separately:
- canonical error
- adaptation magnitude
- residual alignment

The displayed guide may bend toward a same-family live pose within hard anatomical limits. It must stop adapting before a meaningful pose error is normalized away.
