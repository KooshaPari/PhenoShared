import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

/**
 * The host bridge authenticates the WebSocket upgrade with an
 * `Authorization: Bearer <token>` HTTP header (see bridge/src/main.rs).
 * Browsers cannot set headers on a WebSocket handshake, so for local
 * development the dev server proxies `/control/v1` to the loopback bridge and
 * adds the header on the server side. The token never needs to reach the
 * browser for the request to be authorized.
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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const bridgeToken = env.VITE_BRIDGE_TOKEN?.trim();
  const bridgeTarget =
    env.HARNESSDESK_BRIDGE_TARGET?.trim() || "http://127.0.0.1:8788";

  return {
    plugins: [react()],
    server: bridgeToken
      ? {
          proxy: {
            [BRIDGE_PROXY_PATH]: {
              target: bridgeTarget,
              ws: true,
              changeOrigin: false,
              headers: { Authorization: `Bearer ${bridgeToken}` },
            },
          },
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
