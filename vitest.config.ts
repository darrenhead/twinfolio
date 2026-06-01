import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Project root with a trailing slash, so the `@/…` path alias used across the
// app resolves the same way in tests as it does under Next.
const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
    include: ["{lib,app,components}/**/*.test.{ts,tsx}"],
  },
  resolve: {
    alias: [{ find: /^@\//, replacement: root }],
  },
});
