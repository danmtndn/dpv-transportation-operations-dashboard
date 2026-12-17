import path from "node:path";
import { defineConfig } from "vitest/config";

export const TEST_DATABASE_PORT = 54330;

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
      "server-only": path.resolve(__dirname, "tests/support/empty.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/support/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 120_000,
    env: {
      DATABASE_URL: `postgres://postgres:postgres@localhost:${TEST_DATABASE_PORT}/dpv_test`,
      BETTER_AUTH_SECRET: "test-secret-not-used-anywhere-else-0123456789",
      BETTER_AUTH_URL: "http://localhost:3000",
      SEED_ADMIN_PASSWORD: "admin-test-password",
      SEED_VIEWER_PASSWORD: "viewer-test-password",
    },
  },
});
