# Security and data boundary

The public application has no backend API, authentication, account system, actual wallet-code storage, payment action, cookie manipulation, automatic outbound affiliate routing or live URL fetch. Its deployed CSP forbids connect-src, embedded objects, external scripts and form navigation. Explicit user-selected external anchors are separate from background acquisition.

All rendered user fields are escaped. Raw HTML is not accepted as a product image, note or promotion. Product illustrations are static original SVG literals. URLs reject executable schemes, embedded credentials, numeric/private-looking endpoints and nonstandard ports. This is an **input guard only**, not a complete remote SSRF defense. A future backend must validate network destinations, connection addresses, redirects and egress independently.

The source preflight utility has two fixed seed targets, TLS hostname verification, resolved-public-IP checks and a pinned connection address. It reads robots metadata only, with request/time/size bounds and no retry loop. It does not authorize source data use or bypass source controls. Both actual attempts failed at DNS; no direct product acquisition was qualified.

Browser storage and exports are not encrypted. Wallet fields are for made-up examples; only a fixed sample code exists. A user may type private text into a notes field despite the warning, so no claim of safe handling for real sensitive data is made. Use a dedicated prototype origin and delete local examples before transferring a device. The operator panel is intentionally accessible to anyone who opens the demo; it cannot control a real worker.

The test harness uses a Storage test double in an isolated document because localhost browser navigation was blocked. This is stated in evidence, not hidden as successful deployed security testing. Production authorization, cross-user isolation, server-side CSRF, real code-vault encryption, dependency/security review, hosted headers, complete accessibility and restore behavior remain unqualified.

Two tabs can still race on whole-snapshot updates. The storage event handler can load newer revisions, but it is not a compare-and-swap transaction or collaboration protocol. Use one tab for stateful demonstration; do not promote browser-local storage into the alpha's authoritative account store.
