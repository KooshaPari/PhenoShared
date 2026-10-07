# Pose Roulette v0.7.1-rc.17

**Early-access web package. No APK or IPA in this release.**

## What is new

After taking a photo, Pose Roulette can now build an **Instagram / Edits template pack**: three ordered silent vertical clips for the actual spin, selected pose, and final-photo hold, plus the selected reference and the untouched clean original. If a subject cutout is already prepared, it is included too.

The app tries a multi-file system share when the browser supports it. Choose Instagram / Edits there if it appears; otherwise save the files individually and import them into the editor. This is an editor handoff, **not a claim that Instagram published anything** or that arbitrary template slots can be filled automatically.

The normal one-file cinematic recap remains available.

## Why the clips are silent

Pose Roulette does not copy template audio or bundle music it does not own. Choose the actual Reel/Edits template and licensed/trending music inside the destination editor. The clean original remains a separate, unchanged file.

## Deploy

The existing Vercel project deploys `KooshaPari/PhenoApps`, branch `pose-roulette/web`, root `apps/pose-roulette/web`, output `public/`. Push reviewed candidate changes to that branch to update the same site. The project retains its legacy v4.8 name; use page metadata and `release.json` for the app version.

Keep the same Vercel URL and browser to retain the same storage origin. Export your deck first as a backup; do not clear site data merely to update. The app/help metadata should say **v0.7.1-rc.17**.

The deck schema and prepared-reference cache identity are unchanged, so this social-export feature does not intentionally force reference reprocessing.

## Current product behavior

Upload your own references, spin, select a pose, and use the embedded camera or your usual Camera app. Prepared masks can drive approximate silhouette alignment even when reference joints are unavailable. Bounded guide adaptation remains experimental. Guides are preview-only; clean originals, recap videos, and template clips are separate outputs.

## Still open

Real iPhone/Pixel model quality, processing time, camera parity and deformation quality remain acceptance work. An Android 0.5.8+10 development-signed debug APK has been built, but phone installation and acceptance remain open. iOS has an earlier unsigned compile; a signed installable IPA remains paused. Direct Instagram API publishing, Snapchat integration, remote/SAM refinement and on-device semantic-model assistance remain separate optional tracks.

## Source and records

- `VERSION` + `releases/current.json`: current identity and availability.
- `releases/history.json`: reviewed source for product and engineering notes.
- `CHANGELOG.md`: user-facing release record.
- `CHANGELOG.engineering.md`: technical evidence and caveats.
- `VERSIONING.md`: SemVer/release rules.
- Existing test/evidence/research folders: earlier development evidence with their original limitations.

