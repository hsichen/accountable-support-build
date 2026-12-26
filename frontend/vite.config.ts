import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const frontendPort = process.env.SUPPORT_FRONTEND_PORT ?? "5180";
const backendPort = process.env.SUPPORT_BACKEND_PORT ?? "8780";

export default defineConfig({
  plugins: [react()],
  // One cache per port, so the end-to-end tests don't disturb a running copy of Support
  cacheDir: `node_modules/.vite-${frontendPort}`,
  server: {
    proxy: { "/api": `http://127.0.0.1:${backendPort}` },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
  },
});
