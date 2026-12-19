import { expect, expectAccessible, tabTo, test } from "./helpers";

test.beforeEach(({ page }) => page.goto("http://localhost:5171/").then(() => {}));

test("independent counters with derived values", async ({ page }) => {
  const a = page.getByRole("region", { name: "Counter A" });
  const b = page.getByRole("region", { name: "Counter B" });
  await expect(a).toContainText(/A: 0\s+Double: 0/);
  await expect(b).toContainText(/B: 0\s+Double: 0/);
  const increment = a.getByRole("button", { name: "Increment" });
  await increment.click();
  await increment.click();
  await expect(a).toContainText(/A: 2\s+Double: 4/);
  await expect(b).toContainText("B: 0");
  await b.getByRole("button", { name: "Decrement" }).click();
  await expect(b).toContainText(/B: -1\s+Double: -2/);
  await expect(a).toContainText("A: 2");
  await a.getByRole("button", { name: "Reset" }).click();
  await expect(a).toContainText(/A: 0\s+Double: 0/);
  await expect(b).toContainText("B: -1");
});

test("keyboard use keeps focus", async ({ page }) => {
  await tabTo(page, "section:first-of-type button:first-of-type");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: "A: 2" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Counter A" }).getByRole("button", { name: "Increment" })).toBeFocused();
});

test("has no detectable accessibility problems", async ({ page }) => expectAccessible(page));
