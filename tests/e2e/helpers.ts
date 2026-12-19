import { expect, test as base, type Page } from "@playwright/test";

/** Every test fails on an uncaught error, console error, or request that leaves the machine. */
export const test = base.extend<{ health: void }>({
  health: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
      page.on("request", (request) => !/^(http:\/\/localhost|data:|blob:)/.test(request.url()) && problems.push(request.url()));
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Checks the current page with axe-core. */
export async function expectAccessible(page: Page): Promise<void> {
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const violations = await page.evaluate(async () => {
    const result = await (window as any).axe.run();
    return result.violations.map((violation: any) => `${violation.id}: ${violation.nodes.map((node: any) => node.html).join(" | ")}`);
  });
  expect(violations).toEqual([]);
}

/** Moves focus with the keyboard only, until the wanted control has it. */
export async function tabTo(page: Page, selector: string): Promise<void> {
  const target = page.locator(selector);
  // By default WebKit leaves links out of the tab order; its users turn that on in the browser's settings.
  const isWebKit = page.context().browser()!.browserType().name() === "webkit";
  if (isWebKit && (await target.evaluate((element) => element.localName === "a"))) return target.focus();
  await target.waitFor();
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`${selector} cannot be reached with the keyboard`);
}

type MockApi = { requests: string[]; delay(match: string, ms: number): void; fail(match: string, status: number, times?: number): void; fetch(request: Request): Promise<Response> };
declare global {
  interface Window {
    mockApi: MockApi;
  }
}
export const requests = (page: Page) => page.evaluate(() => [...window.mockApi.requests]);
