import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

/**
 * The host bridge authenticates the WebSocket upgrade with an
 * `Authorization: Bearer <token>` HTTP header (see bridge/src/main.rs), and it
 * does the same for the per-adapter ACP channel it hands out at `/acp/<uuid>`.
 * Browsers cannot set headers on a WebSocket handshake, so for local
 * development the dev server proxies both `/control/v1` and `/acp` to the
 * loopback bridge and adds the header on the server side. The token never needs
 * to reach the browser for the request to be authorized.
 *
 * Point `VITE_BRIDGE_URL` at this same-origin proxy path when developing
 * against `npm run dev`, e.g.
 *   VITE_BRIDGE_URL=ws://127.0.0.1:5173/control/v1
 *
 * This proxy is a development-server convenience only. It is not part of a
 * production build, and it does not make the bridge public: the bridge stays
 * bound to loopback.
 */
const BRIDGE_PROXY_PATH = "/control/v1";
const ACP_PROXY_PATH = "/acp";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const bridgeToken = env.VITE_BRIDGE_TOKEN?.trim();
  const bridgeTarget =
    env.HARNESSDESK_BRIDGE_TARGET?.trim() || "http://127.0.0.1:8788";

  return {
    plugins: [react()],
    server: bridgeToken
      ? {
          proxy: Object.fromEntries(
            [BRIDGE_PROXY_PATH, ACP_PROXY_PATH].map((path) => [
              path,
              {
                target: bridgeTarget,
                ws: true,
                changeOrigin: false,
                headers: { Authorization: `Bearer ${bridgeToken}` },
              },
            ]),
          ),
        }
      : undefined,
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.{ts,tsx}"],
      setupFiles: ["./src/test-setup.ts"],
      restoreMocks: true,
    },
  };
});
