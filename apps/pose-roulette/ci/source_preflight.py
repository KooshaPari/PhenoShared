from pathlib import Path
import re, sys, ast

root=Path(__file__).resolve().parents[1]
fail=[]

def check(name,ok):
    print(("PASS " if ok else "FAIL ")+name)
    if not ok: fail.append(name)

pub=(root/"pubspec.yaml").read_text()
m=re.search(r"^version:\s*([^\s]+)",pub,re.M)
check("pubspec has SemVer-like product version",bool(m and re.fullmatch(r"\d+\.\d+\.\d+\+\d+",m.group(1))))

capture=(root/"lib/capture.dart").read_text()
guide=(root/"lib/guide.dart").read_text()
prepare=(root/"ci/prepare.py").read_text()
preprocess=(root/"lib/preprocess.dart").read_text()
app_delegate=(root/"platform/ios/AppDelegate.swift").read_text()
android_bridge=(root/"platform/android/MainActivity.kt").read_text()
recap=(root/"platform/ios/RecapRenderer.swift").read_text()

check("native HUD contains no literal undefined", "'undefined'" not in capture and '"undefined"' not in capture)
check("native HUD uses supported Flutter font weights", "FontWeight.w650" not in capture)
check("active GuideLayer source has no undeclared warp fields", not any(token in guide for token in ["warp.isEmpty","canonical.isEmpty","adaptiveX:adaptiveX"]))
check("iOS AppDelegate references recap renderer", "RecapRenderer" in app_delegate)
check("iOS recap renderer exists", "class RecapRenderer" in recap)
check("prepare script embeds recap renderer into registered AppDelegate source", "ios_dest.write_text" in prepare and "recap.read_text()" in prepare)
check("Android bridge is copied into namespace path", 'space/phenotype/pose/MainActivity.kt' in prepare)
check("native source uses subject segmentation wording, not nonexistent native ONNX claim", "Native ONNX Runtime" not in capture)
check("native fast pose and cutout futures start before either is awaited", "final poseFuture=" in preprocess and "final maskFuture=" in preprocess and preprocess.index("final maskFuture=")<preprocess.index("final poseResult=await poseFuture"))
check("native quality pose and matte futures start before either is awaited", "final accurateFuture=" in preprocess and "final matteFuture=" in preprocess and preprocess.index("final matteFuture=")<preprocess.index("final result=await accurateFuture"))
check("source preflight has no undeclared third-party Python dependency", not any((isinstance(n, ast.Import) and any(a.name.split(".")[0] not in sys.stdlib_module_names for a in n.names)) or (isinstance(n, ast.ImportFrom) and (n.module or "").split(".")[0] not in sys.stdlib_module_names) for n in ast.walk(ast.parse(Path(__file__).read_text()))))
check("iOS static reference pose uses Apple Vision", '"poseImage"' in app_delegate and "VNDetectHumanBodyPoseRequest" in app_delegate)
native=(root/"lib/native.dart").read_text()
check("Dart bridge exposes native reference pose", "poseImage(String input)" in native)
check("iOS preprocessing prefers native Vision reference pose", bool(re.search(r"Platform\.isIOS\s*\?\s*_nativeReferencePose\(path\)", preprocess)))
check("Android quality matte requests confidence mask", "enableForegroundConfidenceMask" in android_bridge and "foregroundConfidenceMask" in android_bridge)
check("Android quality matte no longer saves foreground RGB as a mask", "foregroundBitmap" not in android_bridge)
check("native camera has an honest guide preparation surface", "class GuidePrepOverlay" in capture and "Continue without guide" in capture and "LinearProgressIndicator" in capture)
check("native camera does not deliberately show a ghost reference while mask is missing", "if(mask==null&&!guideBypass&&mode!='off')" in capture)

check("native camera imports live selfie segmentation", "google_mlkit_selfie_segmentation" in capture)
check("native camera has independent silhouette lane", "_onSilhouetteFrame" in capture and "unawaited(_onSilhouetteFrame" in capture)
check("native camera derives canonical silhouette from prepared mask", "SilhouetteStats.fromRgba" in capture)
check("native camera exposes auto-align fallback", "Auto-align guide" in capture and "shapeReliable" in capture)
check("native source has no escaped Dart interpolation", r"\\${" not in capture)
silhouette=(root/"lib/silhouette_fit.dart").read_text()
check("native silhouette matcher exists", "class SilhouetteStats" in silhouette and "compareSilhouettes" in silhouette)
check("native silhouette matcher estimates principal axis", "atan2(2*cxy" in silhouette)
check("native silhouette tests exist", (root/"test/silhouette_fit_test.dart").exists())

check("quality readiness requires a retained mask", "pose.prep.ready=true;" not in preprocess and "pose.prep.ready=pose.maskPath!=null;" in preprocess)
check("parallel perception errors have immediate observers", "observePreparationLane" in (root/"lib/preparation_lane.dart").read_text() and "final maskFuture=observePreparationLane(" in preprocess and "final matteFuture=observePreparationLane(" in preprocess)
check("late preprocessing requires current ownership", "_owns(pose,revision)" in preprocess)
check("stale camera evidence expires", "now-lastPoseEvidenceMs>1200" in capture and "now-lastSilhouetteEvidenceMs>1200" in capture)
check("automatic mask publication never overwrites manual cache path", "mask-auto-${uniqueId()}" in preprocess and "File(generated).copy(stable)" not in preprocess)
check("manual ownership precedes asynchronous correction write", capture.index("widget.pose.prep.quality='manual';") < capture.index("await widget.deck.setMask(widget.pose,result.png!)"))
check("manual guides are excluded from fast queue", "pose.prep.quality=='manual' || _fastQueued" in preprocess)
check("preparation lane regression tests exist", (root/"test/preparation_lane_test.dart").exists())
check("native lifecycle carries persisted identity and terminal outcome", "PreparationJob.fromJson(j['job'])" in (root/"lib/domain.dart").read_text() and "sourceRevision" in (root/"lib/preparation_job.dart").read_text())
check("native whole-job timeout invalidates late publication", "await work().timeout(budget)" in preprocess and "_revisions[pose.id]=revision+1" in preprocess)
check("native failed preparation stops the indefinite progress indicator", "if(!stopped)const LinearProgressIndicator()" in capture and "Retry guide" in capture)
check("native tracking only exposes qualified body coaching", "tracking.state==TrackingState.body" in capture and "qualifiedFit" in capture)
check("native anatomical candidates have independent safety qualification", "qualifyAnchors" in (root/"lib/pose_fit.dart").read_text() and (root/"test/anchor_safety_test.dart").exists())
if fail:
    print("\nFAILED:",", ".join(fail))
    sys.exit(1)
print("\nNative static source preflight passed.")
