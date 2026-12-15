import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["backend/tests/**/*.test.ts", "mcp-server/tests/**/*.test.ts"],
    setupFiles: ["scripts/test-setup.ts"],
  },
});
