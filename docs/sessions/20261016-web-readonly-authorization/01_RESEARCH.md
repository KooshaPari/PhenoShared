# Web read-only authorization prerequisite

Base: cc8207dde34bc29eb4620d01b73bb0edf6d9a7bd (safe integrated candidate).

Research: existing main.rs routes authenticate native bearer headers; no browser route
is added here. rpc.rs permits browse opens, while acp_policy.rs permits interaction
controller metadata and prompt/cancel after a matching native controller grant.
Thus browse mode alone cannot enforce the web contract. connections.rs persists open
identity; acp.rs owns the final child-stdin boundary and callback-response forwarding.
All these boundaries must preserve the authorization class selected by a trusted
transport, rather than accepting a class from client parameters.

Changes: private immutable class fields on RPC connection and ACP open; persisted
open class; browser RPC allowlist limited to initialize/health/own open/own close;
ACP allowlist limited to initialize/list/exact scoped passive load, rejecting meta;
controller capabilities removed from read-only responses; supervisor refuses client
permission/question responses and never grants control. Existing safe cancellation
of unsolicited adapter callbacks remains bridge behavior. Native routes cannot attach
to a read-only open and the classes cannot reuse/close each other's opens.

Historical records lacking a class are explicitly Native because the base supports
only native endpoints. New records always encode the class; unknown enum values fail
deserialization. No browser record could have been created by the pre-change base.
Device enrollment, token authentication/revocation and workspace scoping are unchanged.

Validation: cargo test --manifest-path bridge/Cargo.toml -j 2 readonly -- --test-threads=2
passed 3 new tests. The subprocess witness logs child input and confirms five denied
frame forms never arrive after a successful initialize. The policy test seeds an
owned session to prove read-only denial survives otherwise valid controller state.
The RPC test proves same-device cross-class open reuse/close denial and persistence.
Native controls: cargo test ... acp::tests passed 2; cargo test ...
acp_policy::tests::control_requires_matching_grant_and_loss_revokes_it passed 1.
SDKROOT and MACOSX_DEPLOYMENT_TARGET set explicitly; small local work, max 2 Cargo jobs.
No project CLI was found. No HarnessDesk docs-5 product dossier was found by name.
No broad process kills or shared service changes occurred.

This is source-level authorization only. A future browser transport must validate
Cloudflare Access, exact Origin, AuthKit application JWT and pairing before invoking
Connection::with_authorization(..., WebReadOnly), and must check the same class before
attaching an ACP stream. No new public route, AuthKit verifier, browser transport,
provider configuration, deployment or runtime acceptance is included.
