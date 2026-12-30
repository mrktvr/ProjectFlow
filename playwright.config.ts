import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4193";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 1280, height: 980 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "node server/start.ts",
    env: { PORT: "4193", PROJECTFLOW_DATA_FILE: ":memory:" },
    url: baseURL,
  },
});
