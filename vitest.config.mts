import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Vitest runs outside Next’s server module resolver.
      "server-only": "next/dist/compiled/server-only/empty.js",
    },
  },
  test: {
    setupFiles: ["./tests/setup.ts"],
  },
});
