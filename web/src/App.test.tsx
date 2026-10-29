import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthPanel, App } from "./App";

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
});
