import { defineConfig } from "vitest/config";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: [path.join(__dirname, "src", "test", "setup.ts")],
    include: ["src/**/*.test.ts"],
    testTimeout: 10000,
  },
});
