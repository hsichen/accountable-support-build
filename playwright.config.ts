import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// Ports and a database of their own, so the tests can run while Support is in use
const frontendPort = "5190";
// Each test worker reads this file again, so keep the database the first read chose
process.env.SUPPORT_E2E_DB ??= path.join(
  mkdtempSync(path.join(tmpdir(), "support-e2e-")),
  "support.db",
);

export default defineConfig({
  testDir: "e2e",
  // The tests share one database, so they run one at a time
  workers: 1,
  use: {
    baseURL: `http://localhost:${frontendPort}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/dev.mjs",
    url: `http://localhost:${frontendPort}`,
    timeout: 120_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    env: {
      SUPPORT_DB: process.env.SUPPORT_E2E_DB,
      SUPPORT_FRONTEND_PORT: frontendPort,
      SUPPORT_BACKEND_PORT: "8790",
    },
  },
});
