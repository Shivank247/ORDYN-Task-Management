import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  use: { baseURL: "http://127.0.0.1:4179", ...(process.env.ORDYN_BROWSER_CHANNEL ? { channel: process.env.ORDYN_BROWSER_CHANNEL } : {}) },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 800 } } },
  ],
  webServer: { command: "npm run dev -- --host 127.0.0.1 --port 4179 --strictPort", url: "http://127.0.0.1:4179", reuseExistingServer: false, timeout: 60000,
    env: { VITE_API_BASE_URL: "http://127.0.0.1:59999/api", VITE_SOCKET_URL: "http://127.0.0.1:59999" } },
});
