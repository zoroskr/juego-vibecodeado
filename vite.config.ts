import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  // Los modelos 3D van embebidos en el JS para que el build sea autocontenido.
  build: { chunkSizeWarningLimit: 16000, assetsInlineLimit: 4 * 1024 * 1024 },
  test: { include: ["tests/**/*.test.ts"] },
});
