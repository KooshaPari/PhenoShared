# Web reliability candidate 0.7.1-rc.2 — 2026-10-01

Native admission remains blocked; web work continues independently.

A new scheduler regression reproduced an indefinite wait when cache storage hung after inference failure. It failed on rc.1. The cache wrapper now settles in five seconds, preserving a usable guide with a warning on cache failure. Actual IndexedDB write transactions abort at four seconds and release the serialized save queue. A separate regression executes the actual save function and verifies that the next write completes after the abort.

Validation: 27 L1 numerical tests; 10 L2 tests with mocked storage/model/worker environments; wiring/syntax checks and 25 release identity checks L0. These are not actual model inference or phone validation. Browser/deployment observations are recorded separately. No APK/IPA is produced.

The web source is stored under apps/pose-roulette/web. Vercel should deploy this directory, using public as output, with no install or build command. Retain the existing site origin to preserve access to browser-local decks. Historical duplicate projects require explicit deletion approval, and deleting their URLs does not migrate origin-local storage.
