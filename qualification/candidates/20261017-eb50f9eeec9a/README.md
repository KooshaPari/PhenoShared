# One corrected blank-target attach: qualified diagnostic evidence

This is archived qualification evidence in the private audit repository. It is not a
platform implementation or adoption decision. Do not execute this fixed-root
candidate: its one-use allowance is consumed and its runtime/source roots exist.
The controller refuses root reuse. No auto-run entrypoint is provided here.

The exact reviewed manifest SHA256 is
`bba4479961fd34633bae9443b8bf5ab7497c1eaf9e8924c913a210fd5157eee9`.
The six runtime source files, source patches and offline test receipts are preserved
byte-for-byte. The manifest also records superseded source provenance.

## Result and evidence boundaries

On 2026-10-17 at 11:09-11:10 UTC, one new grant was consumed before deployment and
one controller was dispatched. Exactly one user agent-browser CLI command ran:
explicit CDP, a run-private session/socket, `--pin-tab --json tab list`.
CLI exit was zero. Successful JSON reported one active original `about:blank`
page; independent post-attach CDP and the pinned binding agreed with its original
identity. The preseeded binding is explicitly INPUT, never attachment proof.
The worker intentionally stopped before navigation or site actions. No capture
was performed. Browser clean shutdown and owned-unit cleanup were confirmed.

The executor held an exclusive project heartbeat lock from fresh preflight through
fsynced terminal receipts. `terminal.json` records lock ownership at receipt time;
the executor released the lock afterward. Atomic grant reservation and lock
ownership are external executor controls, not implemented by these candidates.

Setup evidence independently checks worker/Chrome cgroup membership and renderer
sandbox status. The whole-unit memory series contains 140 samples, with maximum
421916672 bytes under a 1073741824-byte cap. It does not independently enumerate
CLI/daemon PIDs and is not sustained RAM, capacity, concurrency or cost proof.
The intentional diagnostic exception leaves a failed-unit marker despite clean
process shutdown; manager health after marker cleanup is a separate observation.

This result establishes bounded blank-target attachment. It establishes no useful
site workflow, authenticated-profile product, general containment sandbox, user
validation, mature platform, comparative ranking or product acceptance.

## Source and test provenance

Official agent-browser v0.38.2 commit:
`39a74c70d7759d5a6de7a22c04570bb626bbd081`.
Installed Linux binary SHA256 matches the official release digest:
`a54b765192db774666f0513fa8b545a298753b6f29e73bcdf4a1e78f18e7c0e1`.
No-URL `open` emits another launch; `tab list` preserves the explicit attachment.
A new pinned session otherwise creates a new tab, so this diagnostic supplies an
exact, independently observed original-target binding in its private socket dir.

All critical command/seed/validation calls use the verified contract object.
The worker and controller verify exact sibling bytes and execute those bytes,
bypassing module caches and sys.path. Packaged broker, target-correlation and bus
helper sources have only Python standard-library transitive imports.

`test-receipt.json` records eight candidate tests passing: five full attach-function
cases using fake process/CDP transports with poisoned imports, two interruption
cases, and the bootstrap check covering both entrypoints. Restoring the prior bare
import makes the positive behavioral test fail (negative control). Final compileall
passed. These offline tests are not themselves live browser proof; the separate
live evidence supplies that bounded result.

## Included evidence

`evidence/` is a selected publication set. It excludes ephemeral lease credentials,
profile contents and unrelated raw transport payloads. The full local bundle is
`/Users/kooshapari/Downloads/browser-corrected-live-20261017-eb50f9eeec9a`.
`ORIGINAL-LOCAL-BUNDLE-HASHES.json` describes that larger original bundle, including
files intentionally omitted here. `PUBLISHED-HASHES.json` covers only this published
set and is the appropriate portable integrity check.

## Publication projection correction (2026-10-17)

`evidence/setup-proof.json` is now an explicitly marked sanitized publication
projection. Three renderer argv fields previously included an exact leased profile
path. Rules version `browser-publication-redaction/v1` replaces that path with
`<REDACTED_LEASE_PROFILE_PATH>`. The independent raw local bundle remains unchanged.
`publication-redaction-20261017.json` records source/output hashes and JSON Pointer
locations without recording the sensitive path. Frozen runtime sources, trial
count, target identity and cleanup observations are unchanged.

The previous index is retained as
`PUBLISHED-HASHES.before-redaction-20261017.json`: it describes the historical
pre-redaction projection and must not be used as the current byte inventory.
`PUBLISHED-HASHES.json` is the current projection inventory. The original local
bundle index is unchanged. Earlier private Git history retains the prior bytes;
this fix-forward correction does not claim to purge history.

The local lease token is an integer fencing counter. The publication scan checks
for an actual lease-token field/value pair or credential object; it does not claim
that an ordinary decimal integer is absent from all published bytes. No matching
lease-token field/value pair was found. The consumed nonce is an identifier for
an already-used, fixed-root allowance and cannot authorize another trial.

Additional assurance limits: heartbeat lock ownership was self-reported by the
executor; no independent held-FD snapshot was retained. CLI/daemon PIDs were not
recorded separately. The controller checked cgroup emptiness, but the publication
does not retain raw terminal `cgroup.events` bytes. These limits require prospective
instrumentation in any future authorized trial, not reconstruction of missing proof.
