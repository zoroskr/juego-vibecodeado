import { defineConfig } from "vitest/config";

export default defineConfig({
  build: { chunkSizeWarningLimit: 6000 },
  test: { include: ["tests/**/*.test.ts"] },
});
