import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";
import { useEffect, useRef, useState } from "react";
import { readHarnessPreference, readBridgeSettings, type BridgeAdapter, type BridgeState, type SessionsState } from "./bridge";
import { openBridgeConnection } from "./bridgeConnection";
import type { AcpAgentInfo, BridgeSession, SessionPage } from "./sessions";

type AuthUser = {
  firstName: string | null;
  lastName: string | null;
  email: string;
};

type AuthPanelProps = {
  state: "loading" | "unauthenticated" | "authenticated";
  user?: AuthUser | null;
  onSignIn: () => void;
  onSignOut: () => void;
};

export function AuthPanel({ state, user, onSignIn, onSignOut }: AuthPanelProps) {
  if (state === "loading") {
    return (
      <div className="auth-message" role="status" aria-live="polite" aria-busy="true">
        Checking your sign-in status…
      </div>
    );
  }

  if (state === "unauthenticated") {
    return (
      <div className="auth-message">
        <p className="muted">Sign in to your HarnessDesk account.</p>
        <button className="button button-primary" type="button" onClick={onSignIn}>
          Sign in with WorkOS
        </button>
      </div>
    );
  }

  const name = [user?.firstName, user?.lastName].filter(Boolean).join(" ");
  const identity = name || user?.email || "Signed-in user";

  return (
    <div className="auth-message authenticated">
      <p>
        Signed in as <strong>{identity}</strong>
      </p>
      <button className="button button-secondary" type="button" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );
}

function WorkOSAuthPanel() {
  const { isLoading, user, signIn, signOut } = useAuth();

  return (
    <AuthPanel
      state={isLoading ? "loading" : user ? "authenticated" : "unauthenticated"}
      user={user}
      onSignIn={() => void signIn()}
      onSignOut={() => void signOut({ returnTo: window.location.origin })}
    />
  );
}

function AccountAccess() {
  const clientId = import.meta.env.VITE_WORKOS_CLIENT_ID?.trim();

  return (
    <section className="panel access-panel" aria-labelledby="access-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">ACCOUNT</p>
          <h2 id="access-title">Access</h2>
        </div>
        <span className={`status-pill ${clientId ? "status-ready" : "status-muted"}`}>
          {clientId ? "AuthKit ready" : "Not configured"}
        </span>
      </div>
      {clientId ? (
        <AuthKitProvider clientId={clientId}>
          <WorkOSAuthPanel />
        </AuthKitProvider>
      ) : (
        <p className="muted">WorkOS sign-in is unavailable until a client ID is configured.</p>
      )}
    </section>
  );
}

const PILL_LABEL: Record<BridgeState["status"], string> = {
  "not-configured": "Disconnected",
  connecting: "Connecting",
  connected: "Connected",
  failed: "Unavailable",
};

const PILL_CLASS: Record<BridgeState["status"], string> = {
  "not-configured": "status-offline",
  connecting: "status-pending",
  connected: "status-ready",
  failed: "status-error",
};

type ListSessions = (cursor?: string) => Promise<SessionPage>;

const REFUSED_SESSIONS: ListSessions = () =>
  Promise.reject(new Error("this view cannot page the host session list"));

function SessionRow({ session }: { session: BridgeSession }) {
  return (
    <li className="session-row">
      <p className="session-title">{session.title}</p>
      <dl className="session-facts">
        <dt>cwd</dt>
        <dd className="mono">{session.cwd}</dd>
        <dt>session</dt>
        <dd className="mono">{session.sessionId}</dd>
        <dt>updated</dt>
        <dd className="mono">{session.updatedAt}</dd>
      </dl>
    </li>
  );
}

type ReadyListing = Extract<SessionsState, { status: "ready" }>;

/** Human-readable provenance for the adapter that served the listing. */
function describeProvenance(adapter: AcpAgentInfo | null, harnessId: string): string {
  if (!adapter) return harnessId;
  const label = adapter.title ?? adapter.name;
  const version = adapter.version ? ` ${adapter.version}` : "";
  return `${label}${version} (${harnessId})`;
}

/** Reports ACP availability exactly as advertised, never upgraded. */
function describeAcpState(adapter: BridgeAdapter): string {
  if (!adapter.acpAvailable) return "ACP unavailable";
  return adapter.acpTransport ? `ACP available (${adapter.acpTransport})` : "ACP available";
}

function SessionList({
  listing,
  listSessions,
}: {
  listing: ReadyListing;
  listSessions: ListSessions;
}) {
  const [extra, setExtra] = useState<BridgeSession[]>([]);
  const [cursor, setCursor] = useState<string | null>(listing.nextCursor);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A double click can land before React re-renders the disabled button, so the
  // in-flight guard is state, not just the `disabled` attribute.
  const inFlight = useRef(false);

  useEffect(() => {
    // A newly reported page replaces anything accumulated from a prior one.
    setExtra([]);
    setCursor(listing.nextCursor);
    setError(null);
    setPending(false);
    inFlight.current = false;
  }, [listing]);

  const rows = [...listing.sessions, ...extra];
  const loadMore = () => {
    if (!cursor || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    listSessions(cursor)
      .then((page) => {
        setExtra((current) => {
          // Never render the same session twice if the adapter repeats a row.
          const known = new Set(
            [...listing.sessions, ...current].map((session) => session.sessionId),
          );
          return [...current, ...page.sessions.filter((session) => !known.has(session.sessionId))];
        });
        setCursor(page.nextCursor);
      })
      .catch((reason: unknown) => {
        // Show the adapter's real error text, never an empty success.
        setError(reason instanceof Error ? reason.message : "session listing failed");
      })
      .finally(() => {
        inFlight.current = false;
        setPending(false);
      });
  };

  const adapter = listing.adapter;
  const provenance = describeProvenance(adapter, listing.harnessId);

  return (
    <div className="session-section">
      <div className="session-heading">
        <h4 className="host-subhead">Sessions</h4>
        <span className="session-count">
          {rows.length === 1 ? "1 session reported" : `${rows.length} sessions reported`}
        </span>
      </div>
      <p className="muted session-source">Listed by {provenance} via session/list.</p>
      {rows.length === 0 ? (
        <p className="muted session-empty">No sessions reported by this adapter.</p>
      ) : (
        <ul className="session-list">
          {rows.map((session) => (
            <SessionRow key={session.sessionId} session={session} />
          ))}
        </ul>
      )}
      {error ? (
        <p className="session-error" role="alert">
          Could not load more sessions: {error}
        </p>
      ) : null}
      {cursor ? (
        <button
          className="button button-secondary load-more"
          type="button"
          onClick={loadMore}
          disabled={pending}
        >
          {pending ? "Loading more…" : "Load more"}
        </button>
      ) : (
        <p className="muted session-empty">No further pages reported.</p>
      )}
    </div>
  );
}

function SessionPanel({
  sessions,
  listSessions,
}: {
  sessions: SessionsState;
  listSessions: ListSessions;
}) {
  if (sessions.status === "loading") {
    return (
      <div className="session-section" role="status" aria-live="polite" aria-busy="true">
        <h4 className="host-subhead">Sessions</h4>
        <p className="muted">Asking the negotiated adapter for its session list…</p>
      </div>
    );
  }

  if (sessions.status === "unavailable") {
    return (
      <div className="session-section">
        <h4 className="host-subhead">Sessions</h4>
        <p className="session-error" role="alert">
          Sessions unavailable: {sessions.reason}
        </p>
        <p className="muted session-empty">
          No session rows are shown, because none were returned by this host.
        </p>
      </div>
    );
  }

  return <SessionList listing={sessions} listSessions={listSessions} />;
}

function BridgeDetails({
  state,
  listSessions = REFUSED_SESSIONS,
}: {
  state: BridgeState;
  listSessions?: ListSessions;
}) {
  if (state.status === "not-configured") {
    return (
      <div className="empty-state">
        <div className="empty-mark" aria-hidden="true">—</div>
        <h3>No host connected</h3>
        <p>
          The private host bridge is not configured here. No session data is available.
        </p>
      </div>
    );
  }

  if (state.status === "connecting") {
    return (
      <div className="empty-state" role="status" aria-live="polite" aria-busy="true">
        <div className="empty-mark" aria-hidden="true">…</div>
        <h3>Contacting host</h3>
        <p>
          Negotiating with the configured private host bridge. No session data is shown
          until that host answers for itself.
        </p>
      </div>
    );
  }

  if (state.status === "failed") {
    return (
      <div className="empty-state">
        <div className="empty-mark" aria-hidden="true">!</div>
        <h3>Host bridge unavailable</h3>
        <p>{state.reason}</p>
        <p>No session data is available from this endpoint.</p>
      </div>
    );
  }

  const { host, health } = state;
  return (
    <div className="host-details">
      <h3>{host.hostName}</h3>
      <dl className="host-facts">
        <dt>Host ID</dt>
        <dd>{host.hostId}</dd>
        <dt>Ready</dt>
        <dd>{health.ready ? "yes" : "no"}</dd>
        <dt>Workspaces</dt>
        <dd>{host.workspaces.length > 0 ? host.workspaces.join(", ") : "none advertised"}</dd>
      </dl>
      <h4 className="host-subhead">Adapters</h4>
      {host.adapters.length === 0 ? (
        <p className="muted">This host advertised no adapters.</p>
      ) : (
        <ul className="adapter-list">
          {host.adapters.map((adapter) => (
            <li key={adapter.harnessId}>
              <span className="adapter-name">{adapter.displayName}</span>
              <span className="adapter-state">{describeAcpState(adapter)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted host-note">
        Read-only view. Session rows below come from this host's own session-list
        response; nothing is cached, sampled, or invented.
      </p>
      <SessionPanel sessions={state.sessions} listSessions={listSessions} />
    </div>
  );
}

export function BridgeStatus({
  state,
  listSessions,
}: {
  state: BridgeState;
  listSessions?: ListSessions;
}) {
  return (
    <section className="panel bridge-panel" aria-labelledby="bridge-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PRIVATE HOST</p>
          <h2 id="bridge-title">Host bridge</h2>
        </div>
        <span className={`status-pill ${PILL_CLASS[state.status]}`}>
          <span className="status-dot" aria-hidden="true" />
          {PILL_LABEL[state.status]}
        </span>
      </div>
      <BridgeDetails state={state} listSessions={listSessions} />
    </section>
  );
}

function useBridge(): { state: BridgeState; listSessions: ListSessions } {
  const [state, setState] = useState<BridgeState>(() => ({ status: "not-configured" }));
  const connection = useRef<ReturnType<typeof openBridgeConnection> | null>(null);

  useEffect(() => {
    const env = import.meta.env as unknown as Record<string, string>;
    const settings = readBridgeSettings(env);
    if (!settings.url) {
      // Not configured: do not open a socket at all.
      setState({ status: "not-configured" });
      return;
    }
    const live = openBridgeConnection(settings, setState, undefined, {
      harnessId: readHarnessPreference(env) || undefined,
    });
    connection.current = live;
    return () => {
      connection.current = null;
      live.dispose();
    };
  }, []);

  const listSessions = (cursor?: string) => {
    const live = connection.current;
    if (!live) return REFUSED_SESSIONS(cursor);
    return live.listSessions(cursor);
  };

  return { state, listSessions };
}

function LiveBridgeStatus() {
  const { state, listSessions } = useBridge();
  return <BridgeStatus state={state} listSessions={listSessions} />;
}

export function App() {
  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="HarnessDesk home">
          <span className="brand-mark" aria-hidden="true">H</span>
          <span>HarnessDesk</span>
        </a>
        <span className="topbar-label">READ ONLY</span>
      </header>

      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">YOUR WORKSPACE, AT A GLANCE</p>
        <h1 id="page-title">A clear view of your hosts.</h1>
        <p className="intro-copy">
          HarnessDesk shows session information reported by a paired host. This web view is
          read only.
        </p>
      </section>

      <div className="panels">
        <AccountAccess />
        <LiveBridgeStatus />
      </div>

      <footer className="footer">
        <span>HarnessDesk</span>
        <span>Host data stays on your private bridge.</span>
      </footer>
    </main>
  );
}
