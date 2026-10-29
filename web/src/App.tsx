import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";
import { useEffect, useState } from "react";
import {
  openBridgeConnection,
  readBridgeSettings,
  type BridgeState,
} from "./bridge";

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

function BridgeDetails({ state }: { state: BridgeState }) {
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
              <span className="adapter-state">
                {adapter.acpAvailable
                  ? `ACP available${adapter.acpTransport ? ` (${adapter.acpTransport})` : ""}`
                  : "ACP unavailable"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted host-note">
        Read-only view. Sessions are only shown when a host advertises a supported
        session-list capability; none is negotiated here yet.
      </p>
    </div>
  );
}

export function BridgeStatus({ state }: { state: BridgeState }) {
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
      <BridgeDetails state={state} />
    </section>
  );
}

function useBridgeState(): BridgeState {
  const [state, setState] = useState<BridgeState>(() => ({ status: "not-configured" }));

  useEffect(() => {
    const settings = readBridgeSettings(import.meta.env as unknown as Record<string, string>);
    if (!settings.url) {
      // Not configured: do not open a socket at all.
      setState({ status: "not-configured" });
      return;
    }
    const connection = openBridgeConnection(settings, setState);
    return () => connection.dispose();
  }, []);

  return state;
}

function LiveBridgeStatus() {
  return <BridgeStatus state={useBridgeState()} />;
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
