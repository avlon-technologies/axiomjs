import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const source = (name: string) => fileURLToPath(new URL(`./packages/axiomjs/src/${name}.ts`, import.meta.url));
const resolve = {
  alias: [
    { find: /^axiomjs$/, replacement: source("index") },
    { find: /^axiomjs\/devtools$/, replacement: source("devtools") },
  ],
};

/** All three engines run by default. Set BROWSERS=chromium to run one. */
const browsers = (process.env.BROWSERS ?? "chromium,firefox,webkit").split(",") as ("chromium" | "firefox" | "webkit")[];

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", environment: "node", include: ["packages/*/test/unit/**/*.test.ts", "examples/*/test/**/*.test.ts"] } },
      {
        resolve,
        test: {
          name: "browser",
          include: ["packages/*/test/browser/**/*.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            screenshotFailures: false,
            instances: browsers.map((browser) => ({ browser })),
          },
        },
      },
    ],
  },
});
