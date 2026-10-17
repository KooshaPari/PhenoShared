import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";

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

function BridgeStatus() {
  return (
    <section className="panel bridge-panel" aria-labelledby="bridge-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PRIVATE HOST</p>
          <h2 id="bridge-title">Host bridge</h2>
        </div>
        <span className="status-pill status-offline">
          <span className="status-dot" aria-hidden="true" />
          Disconnected
        </span>
      </div>
      <div className="empty-state">
        <div className="empty-mark" aria-hidden="true">—</div>
        <h3>No host connected</h3>
        <p>
          The private host bridge is not configured here. No session data is available.
        </p>
      </div>
    </section>
  );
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
        <BridgeStatus />
      </div>

      <footer className="footer">
        <span>HarnessDesk</span>
        <span>Host data stays on your private bridge.</span>
      </footer>
    </main>
  );
}
