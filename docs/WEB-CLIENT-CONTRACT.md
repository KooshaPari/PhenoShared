# HarnessDesk web client contract

**Status:** first web-delivery slice; implementation and hosted deployment are
separate qualification gates.

## Scope

The first web surface is a read-only browser for host and harness status and
sessions. It may show only information obtained from the current negotiated
host bridge and the selected adapter's actual ACP capabilities and responses.
It may display real host/adapter identity, availability, and sessions returned
by a supported session-list operation. Selecting a returned session may load
that exact session for passive history viewing when the adapter supports it.
Browsing must not create an agent, runtime, pane, or session, take control of an
existing TUI, or change host or harness state.

If negotiation, connectivity, authorization, or capability support is absent,
the page reports the precise unavailable or unsupported state. Empty, stale,
synthetic, sample, guessed, or bundled session data must never be presented as
live. A failed or incomplete query must not be converted into a successful
empty result. The interface must not imply that a session is live merely
because its persistent ID exists.

The first hosted frontend target is Cloudflare Pages at the selected preview
hostname `preview.harnessdesk.pheno.studio`. Vercel is a follow-on, not part of
this delivery slice. Hosted web-to-Mac reach is intended to use an
Access-protected Cloudflare Tunnel after provider authorization and daemon
configuration are qualified. The hostname and target are approved; this
contract does not authorize creating DNS, Access, or Tunnel configuration, or
enabling the Tunnel. Deployment remains unqualified and blocked by those gates.

## Invariants

- Read-only means no prompt submission, cancellation, permission/question
  response, session creation/termination, takeover, terminal input, file write,
  diff mutation, arbitrary command, or push registration. Do not render these
  as enabled actions or represent them as available capabilities.
- Negotiate `bridge/initialize` before host-control calls and ACP `initialize`
  before ACP methods. Call only capabilities actually returned by the current
  peer. Use opaque pagination cursors as supplied; select and load only an
  exact returned session ID when the adapter advertises the required support.
- Preserve host, harness, session, runtime, pane, and connection identity as
  distinct values. Unknown or conflicting identity is shown as unavailable;
  never repair it by guessing or substituting a different session.
- Keep the bridge origin private. Preserve its private-interface bind and
  reject public or wildcard bridge binds. Cloudflare Access must protect the
  intended web-to-host route; it does not make the bridge public or replace
  bridge authentication, per-device pairing, or negotiated capabilities.
- Do not create a public Tunnel or change provider, DNS, authentication, daemon,
  or deployment configuration as part of the web client contract or this slice.
- No transcript, workspace data, or credentials are included in static page
  fixtures, generated previews, or unauthenticated responses.

## Identity and access boundaries

WorkOS identity represents the signed-in application user. It governs the
web application's own authenticated experience and must not be treated as
proof that a browser/device is paired with a HarnessDesk host.

Host pairing is a separate enrollment and authorization relationship between
the host and a specific client device, using the host bridge's pairing
mechanism and device identity. It is not created by a WorkOS login, a Cloudflare
Access session, or knowledge of a hostname. Revoking or losing either identity
or authorization must fail closed; success in one layer cannot silently grant
the other.

Cloudflare Access protects entry to the hosted-to-private-host route. It is a
network access gate, not host pairing and not ACP capability negotiation. The
host must still authenticate the paired device and advertise the actual
capabilities available to it. A browser with WorkOS and Access sessions but no
valid host pairing must see host data as unavailable.

WorkOS AuthKit application login and WorkOS Connect used as the Cloudflare
Access OIDC integration are separate client/session integrations. Do not assume
that they share a login prompt, cookie, or session. Cloudflare Access requires
its own OIDC client and callback configuration. The host origin must validate
the signature and expected claims of any `Cf-Access-Jwt-Assertion` before
trusting it; the header alone is not proof of identity.

## Acceptance gates

The web slice is accepted only when all applicable gates below have evidence:

1. **Negotiation and provenance:** against a real bridge and adapter, the page
   shows only the negotiated host identity, adapter availability, and actual
   session-list results. A peer with no session-list capability shows that
   listing is unsupported; it does not call the method.
2. **Read-only behavior:** selecting a session displays only that selected
   session's returned history. Tests verify no create, takeover, prompt,
   terminal input, decision, file mutation, or other state-changing method is
   sent, including on reconnect and error paths.
3. **Unavailable and negative states:** unreachable bridge, failed
   initialization, missing adapter, unsupported listing, expired/revoked
   pairing, and mismatched host/session identities have truthful unavailable
   states. No static fixture or prior response is mistaken for current live
   data.
4. **Identity separation:** WorkOS AuthKit login, the distinct WorkOS Connect
   OIDC client/session for Cloudflare Access, and host-device pairing are
   independently tested. No shared browser prompt or session is assumed.
   Passing either hosted access layer without valid device pairing yields no
   host data; pairing alone does not bypass the hosted access gate.
5. **Private reach and hosted target:** verify the origin remains privately
   bound, the approved route is Access-protected, and an unapproved/public
   route cannot reach the bridge. Verify the origin validates the
   `Cf-Access-Jwt-Assertion` signature and claims. Explicitly configure and test
   Access protection for `preview.harnessdesk.pheno.studio`; protection of a
   Pages preview or `*.pages.dev` does not establish protection for this custom
   domain. Deployment remains blocked until DNS, provider authorization, custom
   domain Access coverage, and daemon configuration are qualified. Tunnel
   creation and deployment require a separate authorized execution step.

Source-level checks or a local static page do not prove live host data, hosted
access enforcement, device pairing, or deployment readiness. Vercel support is
a separate follow-on qualification and must preserve these same boundaries.
