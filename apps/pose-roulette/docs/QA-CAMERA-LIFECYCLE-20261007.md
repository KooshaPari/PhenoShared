# Native camera lifecycle candidate — 2026-10-07

Base implementation: 15c26635745bcd4cc0607c7ff5ec5c4d4253164a (built 0.5.8+10). This candidate is unbuilt and does not supersede that APK.

Fixes generation ownership during pending camera initialization, suspension/resume, supersession, countdown and stream restart. Disposes a source image decoded after widget disposal. Lifecycle ownership is shared by capture.dart and camera_lifecycle.dart.

Four asynchronous ownership regressions are authored in test/camera_lifecycle_test.dart. Flutter/Dart are unavailable locally; tests and compilation are pending hosted execution. No physical-camera result is claimed.

Required next cases: run existing suite plus new tests; exercise suspension during plugin initialize/setZoom/startImageStream/takePicture, resume before old completion, camera switching, and leaving during image decoding on target device. Verify the original photo remains safe after any interrupted capture. Start no paid runner or signing workflow.

Source audit: native GuideLayer remains a rigid Matrix4 renderer; articulated/TPS rendering is unimplemented. Manual mask ownership survives failed actions and requires an explicit retry/release policy review before automatic preparation behavior changes.
