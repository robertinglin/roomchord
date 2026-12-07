import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import styleX from "@stylexjs/rollup-plugin";
import { vitePlugin } from "@mtngg/sdk/vite";
import path from "node:path";

export default defineConfig(({ command }) => ({
  root: path.resolve(__dirname),
  base: process.env.MTN_BUNDLE_BASE || "/",
  // The library build inlines React, so it needs NODE_ENV fixed at build time.
  // The dev server keeps React development warnings.
  define: command === "build" ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
  plugins: [react(), styleX({ runtimeInjection: true }), vitePlugin({ archiveManifest: "external" })],
  resolve: {
    alias: {
      "@app": path.resolve(__dirname, "src", "app"),
      "@pages": path.resolve(__dirname, "src", "pages"),
      "@widgets": path.resolve(__dirname, "src", "widgets"),
      "@features": path.resolve(__dirname, "src", "features"),
      "@entities": path.resolve(__dirname, "src", "entities"),
      "@shared": path.resolve(__dirname, "src", "shared")
    },
    dedupe: ["react", "react-dom"]
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    lib: { entry: path.resolve(__dirname, "src", "index.tsx"), formats: ["es"], fileName: () => "mtn-mosh.js" },
    minify: true,
    rollupOptions: {
      output: { codeSplitting: false }
    }
  },
  server: { host: "127.0.0.1", port: 42732, strictPort: true, allowedHosts: ["launch.mtn.gg", "launch.mtn.app", "localhost", "127.0.0.1"] }
}));
