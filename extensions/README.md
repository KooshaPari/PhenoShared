# Capture extension delivery: EXT-0.1.0

**Source and unsigned qualification packages, not signed consumer releases.** Safari and Chromium are priority one; Firefox desktop is priority two. macOS/iOS device qualification is a release gate. The browser-extension family does not imply extensions run inside Chrome or Firefox on iOS. On those surfaces use paste; an eventual native share target is separate work.

## What the code does

Open popup → set the actual HTTPS Shopping Home deployment origin → Read this page → review title, URL and optional size/color suggestions → explicitly consent → Open for review. The web app reads a bounded fragment, clears it immediately and opens a review form. The user still chooses whether to save. No cookies, passwords, page dumps, background browsing, affiliate replacement or purchase authority are requested. A fragment is not sent as an HTTP request query, but it is visible to the receiving page and may briefly appear in local history. Keep the receiving origin trusted; clearing a fragment is not secure deletion from every browser history/sync system.

The extension sanitizes obviously sensitive query parameter names and shows the resulting URL. It cannot detect every secret embedded in a path or unusually named parameter. Never use it on an account, checkout, prescription, banking, webmail or private administrative page. A later native handoff uses a short-lived one-time capture ID after authenticated server support exists, not embedded tokens.

## Safari: two real packaging paths

Apple's current Safari Web Extension Packager in App Store Connect accepts a web-extension ZIP and can build macOS/iOS distribution packages from a browser without a local Mac/Xcode. Use the **Safari** ZIP, an owner-controlled Apple Developer account and a correctly owned app record. This does not guarantee API compatibility, signing completion, TestFlight acceptance or App Store approval. For custom native targets, app groups, native messaging or a tightly integrated mobile app, use a reviewed Xcode project and the converter/native target workflow instead. Do not assume Expo Go packages Safari app extensions. Test installation, per-site permission, reload, private browsing behavior and handoff on real Safari/macOS and Safari/iOS before release. No Apple package has been submitted here.

## Chromium: developer-only local qualification

Extract the Chromium ZIP. On desktop Chrome, open the extension manager, enable Developer mode, choose Load unpacked, and select that folder. Configure a trusted HTTPS owner-preview origin. The popup requires the explicit Read action after opening on a product page. A blocked browser-internal or store page gives a manual fallback; never add `<all_urls>` to make the test green. This path is for the technical reviewer, not public installation. Consumer distribution requires Chrome Web Store registration, accurate privacy/disclosure, package review and update ownership. Test macOS Chrome first, then Windows Chrome/Edge. No Chromium iOS extension is promised.

## Firefox: separate packaging and consent

The Firefox ZIP has a separate manifest and a provisional development add-on ID. Freeze an owner-controlled production ID before first distribution. It declares URL and page-title transmission rather than falsely claiming no data collection. Minimum Firefox 140 supports the chosen consent declaration. Temporary installation through about:debugging is a developer test, not a permanent signed consumer install. Release/beta Firefox normally requires AMO signing for listed or self-distributed extensions. Firefox iOS has no corresponding add-on target. Verify real browser behavior and consent wording before submitting.

## Not built in this extension

No all-page comparison/checkout advisory, creator JavaScript redirect sandbox, background price checks, product-resolution authority, account sync, native iOS share extension or linked account. A signed package and a real-device pass remain separate status fields. `build/` packages were generated using the same tested capture contract; WXT is the recommended later application toolchain, not falsely claimed as used by this dependency-free implementation.
