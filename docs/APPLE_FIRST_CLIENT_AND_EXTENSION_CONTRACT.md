# Apple-first client and extension contract — CLIENT-013

## Product audience versus market evidence

The first recruited cohort is iPhone/iPad and Mac shoppers; Safari and desktop Chromium capture are priority one, Firefox desktop is priority two. This is an owner-directed scope choice, not a claim that nontechnical people cannot or do not choose Android, Windows or Linux. Public US mobile traffic data for September 2026 has a substantial Android share (46.39% versus 53.59% iOS in the cited Statcounter series). It measures sampled traffic, not unique consumers, proficiency, willingness to pay or this sibling's cohort. Validate actual device/browser mix during recruitment without adding browsing surveillance. [S46]

Windows web/Chromium remains a supported secondary qualification target. Android gets standards-based web/paste fallback before any native commitment. No Linux desktop client is planned. Linux can still be the best backend/CI host: server OS selection is not inferred from shoppers' devices. Do not deliberately break web compatibility to express a platform priority.

## Support matrix and honest claims

| Surface | Priority | Initial path | Qualification needed / explicit limitation |
|---|---|---|---|
| macOS Safari | P0 | Web + Safari extension; optional installed web app | Actual Safari engine, per-site permission, extension install/update, private mode, keyboard/VoiceOver |
| iOS/iPadOS Safari | P0 | Responsive web/PWA + Safari web extension | Actual signed extension/container, device permission and handoff; PWA/app/extension storage are distinct |
| macOS Chrome / Edge Chromium | P0 Chrome, P1 Edge | Web/PWA + Chromium extension | Browser-specific install, permission/capture, redirects, denied pages, update paths |
| iOS Chrome / Firefox | P1 web continuity | Responsive web and copy/paste; native share when built | Do not advertise desktop add-ons here. Firefox explicitly does not support its add-on ecosystem on iOS |
| Firefox on macOS / Windows | P1 | Standards web + Firefox extension | Gecko behavior, signed package, data-consent declarations, denied scopes, update/reload |
| Windows Chrome / Edge | P1 | Web/PWA + Chromium extension | Keyboard, scaling, browser storage, download/import; not blocked merely because Apple comes first |
| Android standard browsers | P2/native later | Web and paste | No assumption standard Chrome Android accepts desktop extensions; actual browser capability detection |
| Linux browser | Best effort | Same standards web; no dedicated native app | CI smoke is inexpensive where available, but is not an advertised full-device support commitment |

P0/P1/P2 are priority, not test results. Every release matrix records exact OS, browser, hardware model, installed app/extension version, permissions and test run. “WebKit passed in Linux Playwright” would not mean “Safari iOS passed.” No Apple or Firefox runtime qualification has occurred in this container. Platform declarations cannot be promoted by copying Chromium evidence. [S35, S37, S47–S49]

## Safari delivery and native seams

A Safari web extension is web resources inside an Apple distribution arrangement, not a ZIP a shopper installs into Safari like an unpacked desktop Chromium extension. Apple's current browser-based Safari Web Extension Packager can accept the Safari resources ZIP in App Store Connect, build for macOS/iOS, and route onward to TestFlight or review. An owner-controlled Developer Program membership/app record is required. This corrects the earlier assumption that every Safari package always requires a local Mac/Xcode. Custom native integration remains a separate engineering path. [S35]

For the native iOS app, qualify an explicit Safari extension target and an explicit Share Extension target. Native share can receive a URL from permitted apps without injecting controls into those apps. The host application, Safari JavaScript and native extension execute in separate sandboxes. Use reviewed app groups or native messaging only where required, and store minimal one-time handoff state. Shared container access is not automatically shared login/session authority. Do not send raw credentials to page scripts or automatically move private browser cookies into the app. Apple's native messaging restrictions differ between macOS and iOS; do not assume a macOS message direction exists on iOS. [S37]

Expo's current CNG support for app extensions is experimental. Therefore the native capability spike must happen before promising seamless Expo packaging: create the exact targets, provisioning/app-group identifiers, build signed development binaries, test handoff after process kill, and prove no credential exposure. The fallback is a reviewed native project/target integration, not repeatedly generating unreviewed config plugins until something builds. Expo Go is not qualification of custom targets. [S38]

## Browser abstraction, not imaginary uniformity

The current EXT-0.1.0 packages have no background script and no scheduled collection. The popup's explicit Read action asks only for activeTab, scripting and local settings. This avoids unnecessary service-worker differences for the first capture slice. If V2 adds proactive advisories, introduce optional host permissions with a separate consent and review contract; never silently change the first release to all-site observation.

Later background behavior needs target-specific treatment: Chromium MV3 uses a service worker; Firefox uses supported event/background mechanisms rather than blindly accepting a Chromium service_worker key; Safari has its own lifecycle behavior. A browser suspension or extension update cannot be the only place a due watch/reminder exists. The backend owns persistent schedules. [S47]

Firefox's declared transmission categories reflect selected URL and page-title content; the extension must not claim “none” merely because it has no analytics pixel. AMO signing is separate from temporary developer install, including unlisted/self-distributed releases. A stable owner-controlled extension ID is chosen before first public signing. Chrome and Safari store disclosures describe exactly what is read and sent. [S49, S50]

## Capture sequence and failure contract

`USER_GESTURE → ACTIVE_TAB_GRANTED → READ_SUGGESTIONS → USER_REVIEW → DESTINATION_CONFIRMED → HANDOFF → WEB_REVIEW → SAVE_OR_CANCEL`.

The capture receipt records version, original sanitized product URL, displayed title, suggested variant and source class. It does not include page HTML, cookies, balances, full codes, price or stock certification. A receiver rejects unsupported versions, oversized payloads, unknown fields, credentials or unsafe schemes before rendering. Fragment transport minimizes server access-log exposure but is not equivalent to encryption or universal history deletion. The receiver clears the fragment, displays editable fields and waits for confirmation. No automatic save, fetch, account connection or purchase follows arbitrary page text.

Failure cases: no active tab, restricted scheme, denied site permission, cross-origin frame, merchant requiring login, popup closed, app origin missing/changed, malformed payload, stale app session, duplicate save, network loss, and unsupported OS surface. Each has a plain-language fallback: copy a public product URL; enter title/variant; retain intent without tracking. Do not widen permissions or bypass access restrictions to convert a failure into green.

## PWA and native distinction

Web/PWA, native app and browser extension are three interfaces, not one account by filesystem coincidence. PWA shell caching is limited to app-owned assets. Never cache account responses, wallet secrets, source pages or search results containing private context through a generic cache-all service worker. Offline saves show unsynced status; origin migration/export is explicit. Uninstalling a web app or clearing storage can remove local-only saves. The prototype therefore offers export and warns before reset; production sync remains separate work.

Home Screen web apps on iOS/iPadOS can request web push on supported versions after user action. This does not authorize continuous JavaScript execution or a precise daily client-side scheduler. Use server-side durable jobs and delivery receipts. An inbound native share target is not proved by a PWA manifest; use paste as the universally available fallback until exact platform share behavior is tested. [S39, S41]

## Apple-first design acceptance

Use platform-readable typography, large touch targets, safe-area insets, dynamic text, visible focus, keyboard operability and plain state labels. Prefer at least 44 CSS-pixel interactive targets in the product design while separately evaluating WCAG's applicable criterion/exceptions. Do not use color alone for blocked/stale/unknown. Every modal traps focus, closes through an obvious control/Escape on desktop and returns focus. Test 200% text and browser zoom, landscape/portrait, reduced motion, VoiceOver reading order, external keyboard, touch selection, date input, paste and interrupted uploads. A responsive screenshot is only one layer of this evidence. [S51]

A native app submission must offer genuine utility and accurate metadata; a thin web wrapper is not automatically approved. Physical goods and paid digital functionality follow different App Store payment rules. Do not apply physical-goods checkout exceptions to a paid AI/automation subscription without an applicability review. Account deletion, privacy labels, processor data handling and review access must match actual behavior. [S52]
