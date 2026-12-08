import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    exclude: ["node_modules", "tab-review", ".opencode"],
    // Recreates a dedicated `<db>_test` database per run when a DB URL is set.
    globalSetup: ["./src/lib/__tests__/global-setup.ts"],
  },
});
