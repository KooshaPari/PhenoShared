import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthPanel, App, BridgeStatus } from "./App";
import type { BridgeState, SessionsState } from "./bridge";
import type { BridgeSession } from "./sessions";

const HOST_ID = "7f3c1a52-9d64-4b8e-a1c0-2f5e8b7d3a19";

const connectedState: BridgeState = {
  status: "connected",
  endpoint: "ws://127.0.0.1:5173/control/v1",
  host: {
    protocolVersion: "1",
    hostId: HOST_ID,
    hostName: "kooshapari-mac",
    bridgeInstanceId: "instance-1",
    workspaces: ["home", "repos"],
    capabilities: { filesList: "1" },
    adapters: [
      {
        harnessId: "kcode",
        displayName: "KCode",
        acpAvailable: true,
        acpTransport: "websocket",
        adapterVersion: "0.1",
        capabilities: { acpProxy: "1" },
      },
      {
        harnessId: "jcode",
        displayName: "Jcode",
        acpAvailable: false,
        acpTransport: "websocket",
        adapterVersion: "0.1",
        capabilities: { acpProxy: "1" },
      },
    ],
  },
  health: {
    ready: true,
    hostId: HOST_ID,
    remoteTls: false,
    apns: false,
    herdrTerminal: false,
  },
  sessions: {
    status: "ready",
    sessions: [
      {
        sessionId: "session_ant_1789126437631_bf8c79b80c4d3bd8",
        cwd: "/Users/kooshapari",
        title: "ant",
        updatedAt: "2026-09-12T02:05:59.556192+00:00",
      },
    ],
    nextCursor: null,
    harnessId: "jcode",
    adapter: { name: "jcode", title: "Jcode", version: "0.85.1-k1.1.1" },
  },
};

describe("read-only HarnessDesk shell", () => {
  it("shows a safe loading state without actions", () => {
    render(<AuthPanel state="loading" onSignIn={vi.fn()} onSignOut={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers only sign-in while unauthenticated", () => {
    const onSignIn = vi.fn();
    render(<AuthPanel state="unauthenticated" onSignIn={onSignIn} onSignOut={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Sign in with WorkOS" }));

    expect(onSignIn).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("shows the authenticated identity and sign-out action", () => {
    const onSignOut = vi.fn();
    render(
      <AuthPanel
        state="authenticated"
        user={{ firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" }}
        onSignIn={vi.fn()}
        onSignOut={onSignOut}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(onSignOut).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Sign in with WorkOS" })).not.toBeInTheDocument();
  });

  it("keeps the host bridge explicitly disconnected with no fabricated sessions or controls", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Host bridge" })).toBeInTheDocument();
    expect(screen.getByText("Disconnected")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No host connected" })).toBeInTheDocument();
    expect(screen.getByText(/No session data is available/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /prompt|terminal|approve|connect/i }),
    ).not.toBeInTheDocument();
  });

  it("shows the exact not-configured wording and opens no socket", () => {
    const OriginalWebSocket = globalThis.WebSocket;
    const socketSpy = vi.fn();
    // Any attempted connection would land here and fail the assertion below.
    globalThis.WebSocket = socketSpy as unknown as typeof WebSocket;
    try {
      render(<BridgeStatus state={{ status: "not-configured" }} />);

      expect(screen.getByText("Disconnected")).toBeInTheDocument();
      expect(
        screen.getByText(
          "The private host bridge is not configured here. No session data is available.",
        ),
      ).toBeInTheDocument();
      expect(socketSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.WebSocket = OriginalWebSocket;
    }
  });

  it("renders the connected host identity and adapter display names", () => {
    render(<BridgeStatus state={connectedState} />);

    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "kooshapari-mac" })).toBeInTheDocument();
    expect(screen.getByText(HOST_ID)).toBeInTheDocument();
    expect(screen.getByText("yes")).toBeInTheDocument();
    expect(screen.getByText("KCode")).toBeInTheDocument();
    expect(screen.getByText("Jcode")).toBeInTheDocument();
    // Availability is rendered exactly as negotiated, never upgraded.
    expect(screen.getByText("ACP available (websocket)")).toBeInTheDocument();
    expect(screen.getByText("ACP unavailable")).toBeInTheDocument();
    // Still read only: no action surfaces appear just because a host answered.
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText("No host connected")).not.toBeInTheDocument();
  });

  it("renders a failed negotiation as unavailable with the reason", () => {
    render(
      <BridgeStatus
        state={{
          status: "failed",
          endpoint: "ws://127.0.0.1:5173/control/v1",
          reason: "unauthorized (code -32002)",
        }}
      />,
    );

    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Host bridge unavailable" })).toBeInTheDocument();
    expect(screen.getByText("unauthorized (code -32002)")).toBeInTheDocument();
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("renders the connecting state as busy rather than connected", () => {
    render(<BridgeStatus state={{ status: "connecting", endpoint: "ws://127.0.0.1:5173/control/v1" }} />);

    expect(screen.getByText("Connecting")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "No host connected" })).not.toBeInTheDocument();
  });
});

describe("read-only session browser", () => {
  const readyListing = connectedState.sessions as Extract<SessionsState, { status: "ready" }>;
  const pageTwo = {
    sessions: [
      {
        sessionId: "session_bird_1791965472938_5d3cadf744df6cf4",
        cwd: "/Users/kooshapari/CodeProjects/Phenotype/repos",
        title: "PhenoMLX",
        updatedAt: "2026-10-01T09:00:00.000000+00:00",
      },
    ],
    nextCursor: null,
  };

  it("renders real session rows with title, cwd, session id and timestamp", () => {
    render(<BridgeStatus state={connectedState} />);

    expect(screen.getByText("1 session reported")).toBeInTheDocument();
    expect(screen.getByText("ant")).toBeInTheDocument();
    expect(screen.getByText("/Users/kooshapari")).toBeInTheDocument();
    expect(
      screen.getByText("session_ant_1789126437631_bf8c79b80c4d3bd8"),
    ).toBeInTheDocument();
    expect(screen.getByText("2026-09-12T02:05:59.556192+00:00")).toBeInTheDocument();
    expect(screen.getByText(/Listed by Jcode 0.85.1-k1.1.1 \(jcode\)/)).toBeInTheDocument();
    // Exhausted pagination is stated, not turned into a control.
    expect(screen.getByText("No further pages reported.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("says no sessions were reported when the adapter returned an empty page", () => {
    render(
      <BridgeStatus
        state={{
          ...connectedState,
          sessions: { ...readyListing, sessions: [], nextCursor: null },
        }}
      />,
    );

    expect(screen.getByText("0 sessions reported")).toBeInTheDocument();
    expect(screen.getByText("No sessions reported by this adapter.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText("Connected")).toBeInTheDocument();
  });

  it("shows the real reason when session listing is unavailable", () => {
    render(
      <BridgeStatus
        state={{
          ...connectedState,
          sessions: {
            status: "unavailable",
            reason:
              "the adapter did not advertise sessionCapabilities.list, so sessions were not requested",
          },
        }}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sessions unavailable: the adapter did not advertise sessionCapabilities.list",
    );
    expect(screen.queryByText("0 sessions reported")).not.toBeInTheDocument();
  });

  it("keeps a busy state while sessions are still being asked for", () => {
    render(<BridgeStatus state={{ ...connectedState, sessions: { status: "loading" } }} />);

    const status = screen.getAllByRole("status").at(-1);
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(/Asking the negotiated adapter/)).toBeInTheDocument();
  });

  it("pages with Load more using the adapter's nextCursor", async () => {
    const listSessions = vi.fn().mockResolvedValue(pageTwo);
    render(
      <BridgeStatus
        state={{
          ...connectedState,
          sessions: { ...readyListing, nextCursor: "cursor-page-2" },
        }}
        listSessions={listSessions}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("PhenoMLX")).toBeInTheDocument();
    expect(listSessions).toHaveBeenCalledTimes(1);
    expect(listSessions).toHaveBeenCalledWith("cursor-page-2");
    expect(screen.getByText("2 sessions reported")).toBeInTheDocument();
    // The adapter reported no further cursor, so the control is gone.
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("shows the adapter's error text when a page fails, without dropping rows", async () => {
    const listSessions = vi.fn().mockRejectedValue(new Error("adapter disconnected"));
    render(
      <BridgeStatus
        state={{
          ...connectedState,
          sessions: { ...readyListing, nextCursor: "cursor-page-2" },
        }}
        listSessions={listSessions}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load more sessions: adapter disconnected",
    );
    // The already-listed row is still there.
    expect(screen.getByText("ant")).toBeInTheDocument();
  });

  it("never renders prompt, cancel, or session-creation controls", () => {
    render(
      <BridgeStatus
        state={{
          ...connectedState,
          sessions: { ...readyListing, nextCursor: "cursor-page-2" },
        }}
      />,
    );

    expect(
      screen.queryByRole("button", { name: /prompt|cancel|new session|close|takeover|terminal/i }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});

describe("read-only session paging guards", () => {
  const readyListing = connectedState.sessions as Extract<SessionsState, { status: "ready" }>;
  const paged = {
    ...connectedState,
    sessions: { ...readyListing, nextCursor: "cursor-page-2" },
  };

  it("issues one request even if Load more is clicked twice in a row", async () => {
    let resolve: (value: { sessions: BridgeSession[]; nextCursor: string | null }) => void =
      () => {};
    const listSessions = vi.fn(
      () =>
        new Promise<{ sessions: BridgeSession[]; nextCursor: string | null }>((resolvePage) => {
          resolve = resolvePage;
        }),
    );
    render(<BridgeStatus state={paged} listSessions={listSessions} />);

    const button = screen.getByRole("button", { name: "Load more" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(listSessions).toHaveBeenCalledTimes(1);
    resolve({
      sessions: [
        {
          sessionId: "session_bird_1791965472938_5d3cadf744df6cf4",
          cwd: "/Users/kooshapari",
          title: "PhenoMLX",
          updatedAt: "2026-10-01T09:00:00.000000+00:00",
        },
      ],
      nextCursor: null,
    });
    expect(await screen.findByText("PhenoMLX")).toBeInTheDocument();
    expect(screen.getByText("2 sessions reported")).toBeInTheDocument();
  });

  it("does not render the same session id twice", async () => {
    const listSessions = vi.fn(
      async (): Promise<{ sessions: BridgeSession[]; nextCursor: string | null }> => ({
        // The adapter repeats the row already on screen.
        sessions: readyListing.sessions,
        nextCursor: null,
      }),
    );
    render(<BridgeStatus state={paged} listSessions={listSessions} />);

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    await vi.waitFor(() => expect(listSessions).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("1 session reported")).toBeInTheDocument();
    expect(screen.getAllByText("ant")).toHaveLength(1);
  });
});
