# Web production evidence — 2026-10-01

Source: d1d5eb26c0790ea5f65611aaf118817a2fd9485e (0.7.1-rc.2).
Draft PR: https://github.com/KooshaPari/PhenoApps/pull/176

Vercel project prj_duhJaG7bFkVa7bx9h5GlyJ9r9Eg7 (pose-roulette-v4.8-vercel) is connected to KooshaPari/PhenoApps. Production branch: pose-roulette/web. Root: apps/pose-roulette/web. Framework Other; Node 24.x; public output and empty install/build commands in checked-in vercel.json. No paid plan or credit card added.

Vercel production deployment Gv5XMcV6GJg1XGHZzouY3Tu5DXtC reached Ready in 6 seconds. It references the exact source commit above and assigns the unchanged origin https://pose-roulette-v48-vercel.vercel.app/.

Actual cloud-browser smoke (synthetic fixtures; neither target-device nor model-quality acceptance):
- Live DOM app-version = 0.7.1-rc.2.
- Empty deck starts with Add photos enabled; service-worker cache status appears.
- Uploaded synthetic reference.png; reference count became 1. Preparation reached 1/1 ready with check-guide warning and no blocking work.
- Spin completed and opened the selected reference with capture/original-attachment actions.
- Attached synthetic template-clean-original.jpg through file chooser; review displayed 1600x1200 Camera-app original and explicitly stated camera had not opened.
- Snap recap rendered MP4. Browser video metadata: 720x1280, duration 8.439792 seconds, readyState 4, error null. UI reports about 0.3 MB and slow rendering warning.
- Template pack completed with 7 links: three silent MP4 clips, reference JPG, clean original JPG, manifest JSON, subject cutout PNG.
- Download event handoff timed out twice (regular link then supported media download). No saved MP4 byte/hash/ffprobe validation is claimed. Original byte preservation was not newly checked in browser.

Evidence levels: L0 release identity and source wiring; 27 L1 and 10 mocked L2 regressions; actual browser smoke recorded separately. L3 segmentation quality, L4 phone behavior and L5 acceptance remain unqualified. No APK/IPA.

Cleanup inventory: retain the newly updated pose-roulette-v4.8-vercel project and its origin. Seven older independent Vercel Drop projects remain pending explicit permanent-deletion confirmation: pose-roulette-drop; pose-roulette-v4.1-vercel; pose-roulette-v3.0.1-vercel; pose-roulette-v4.3-vercel; pose-roulette-v4.5-vercel; pose-roulette-v4.7-source; pose-roulette-camera-vercel-v1.1.0. Deleting these removes their deployments and URLs and does not migrate browser-local decks. Unrelated Vercel projects were not changed.
