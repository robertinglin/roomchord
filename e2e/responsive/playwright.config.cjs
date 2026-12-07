const { defineConfig } = require("playwright/test");
const path = require("node:path");

const sizes = [[320, 568], [375, 667], [390, 844], [600, 800], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [844, 390]];

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: /responsive\.test\.cjs$/,
  outputDir: path.resolve(__dirname, "../../test-results/responsive"),
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:42733",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: {
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
    },
  },
  webServer: {
    command: "node node_modules/vite/bin/vite.js --config e2e/responsive/vite.config.mts",
    cwd: path.resolve(__dirname, "../.."),
    url: "http://127.0.0.1:42733/e2e/responsive/index.html",
    reuseExistingServer: !process.env.CI,
  },
  projects: sizes.map(([width, height]) => ({
    name: `${width}x${height}`,
    use: { browserName: "chromium", viewport: { width, height }, hasTouch: width <= 1024 },
  })),
});
