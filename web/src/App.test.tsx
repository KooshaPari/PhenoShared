import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthPanel, App, BridgeStatus } from "./App";
import type { BridgeState } from "./bridge";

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
