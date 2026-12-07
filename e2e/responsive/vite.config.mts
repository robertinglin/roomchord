import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import styleX from "@stylexjs/rollup-plugin";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Render real components with deterministic props, without starting a relay.
// No SDK imports are mocked or substituted by this fixture.
export default defineConfig({
  root: projectRoot,
  plugins: [react(), styleX({ runtimeInjection: true })],
  resolve: {
    alias: Object.fromEntries(["app", "pages", "widgets", "features", "entities", "shared"].map((layer) => [
      `@${layer}`, path.resolve(projectRoot, "src", layer),
    ])),
    dedupe: ["react", "react-dom"],
  },
  build: { outDir: path.resolve(projectRoot, "test-results/responsive-build"), rollupOptions: { input: path.resolve(projectRoot, "e2e/responsive/index.html") } },
  server: { host: "127.0.0.1", port: 42733, strictPort: true },
});
