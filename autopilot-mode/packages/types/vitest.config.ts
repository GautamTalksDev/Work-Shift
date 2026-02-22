import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  test: {
    globals: true,
  },
  resolve: {
    alias: {
      "@autopilot-mode/types": resolve(__dirname, "./src/index.ts"),
    },
  },
});
