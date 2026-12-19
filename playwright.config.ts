import { defineConfig, devices } from "@playwright/test";

const apps = { counter: 5171, todo: 5172, "product-catalog": 5173, "admin-dashboard": 5174 };

/** Tests the production builds, served the way a static host with an index.html fallback would. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  webServer: Object.entries(apps).map(([name, port]) => ({ command: `npm run preview -w ${name}`, port, reuseExistingServer: false })),
});
