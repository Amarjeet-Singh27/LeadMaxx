import { defineConfig } from "@playwright/test";
import "dotenv/config";
if (!process.env.DATABASE_URL?.includes("schema=qa_"))
  throw Error("Run npm run e2e for browser tests");
export default defineConfig({
  workers: 1,
  testDir: "frontend/tests",
  use: {
    baseURL: "http://localhost:5517",
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: [
    {
      command: "tsx backend/src/server.ts",
      env: { CRM_MODE: "simulation", LLM_API_KEY: "" },
      url: "http://127.0.0.1:4410/health",
    },
    {
      command: "vite frontend --port 5517 --strictPort",
      url: "http://localhost:5517",
    },
  ],
});
