# Shopping Home owner preview — DROP-1.3.0

This is the executable consumer preview, not an operated monitoring service. See the kit root START_HERE.md before using it. The consumer deployable is `dist/`; the private project application is `project-dist/`. Never upload this source folder or the full kit to a public static host.

## Build and local test

Use a supported Node LTS and the reviewed TypeScript version in package.json. This runner used Node22.16.0 and the recorded compiler; those environment versions are evidence, not advice to use old security patches in production. On a controlled development machine install the pinned dependencies, generate/review a lockfile and use that lockfile for CI. A network install is not required to open the precompiled deliverable. No dependencies are installed from remote code at application runtime.

Run `npm run build`, `node tests/domain.test.cjs`, `python tests/parity.py`, `node tests/replay.test.cjs`, then the parent-kit grader commands. `python tests/browser.py` is an explicit mocked-Storage DOM layer; `python tests/browser_origin.py` is a separate actual-origin layer. Both are necessary for their claimed scope. `npm run serve` binds a loopback-only development server. It is not production authentication.

## Safe defaults

Source functions return NOT_ENABLED unless explicitly configured. A reviewed host list is a second gate; neither gate constitutes live qualification, source permission, authentication or distributed rate limiting. Do not enable them for public users before the operator and deployed-service requirements pass. The consumer has no email, account, real-code vault, background scheduler, universal search, purchases or promises of fresh retailer state.

Real product/store URLs are references, not the viewer's personal membership or Wallet. Source-derived historical prices are not automatically accepted current observations. The local workspace uses a new storage key; older data remains separate and may be exported for ownership review. Reset affects only this browser, not any remote system.

The standalone HTML is a layout/manual-interaction preview. API routes need a real same-origin server; browser persistence, PWA and CSP must be tested on a real HTTP(S) origin. Product images are merchant-hosted and may be unavailable offline or restricted; text fallback remains usable. No Shopify/Honey/Meta logo or copied proprietary interface is used as Basket branding.

## Extension family

The sibling directory `extensions/` contains distinct Safari/Chromium/Firefox unsigned resources. Safari/Chromium are primary. No iOS Chrome/Firefox extension target or signed native iOS app is implied. The production family recommendation is Next/React DOM + WXT-compatible WebExtensions + Expo/RN, with shared behavior/contracts rather than one universal rendering runtime.
