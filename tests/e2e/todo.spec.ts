import { type Page } from "@playwright/test";
import { expect, expectAccessible, tabTo, test } from "./helpers";

const url = "http://localhost:5172/";
const summary = (page: Page) => page.getByRole("status");
const add = async (page: Page, title: string) => {
  await page.getByLabel("New task").fill(title);
  await page.keyboard.press("Enter");
};

test("adds, completes, filters and removes tasks, with a history of actions", async ({ page }) => {
  await page.goto(`${url}?devtools`);
  const items = page.locator("main li");
  const history = page.getByRole("region", { name: "Todos history" }).locator("code");
  await expect(summary(page)).toHaveText("1 active of 2");
  await expect(history).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Todos history" })).toBeVisible();

  await add(page, "Ship Axiom");
  await expect(summary(page)).toHaveText("2 active of 3");
  await expect(history).toHaveText([/^add\(".+", "Ship Axiom"\)$/]);
  await expect(page.getByLabel("New task")).toHaveValue("");
  await expect(page.getByLabel("New task")).toBeFocused();

  await page.getByLabel("Ship Axiom", { exact: true }).check();
  await expect(summary(page)).toHaveText("1 active of 3");
  await expect(history.last()).toHaveText(/^toggle/);

  await page.getByRole("button", { name: "Completed" }).click();
  await expect(page.getByRole("button", { name: "Completed" })).toHaveAttribute("aria-pressed", "true");
  await expect(items).toContainText(["Read docs", "Ship Axiom"]);
  await page.getByRole("button", { name: "Remove Read docs" }).click();
  await expect(items).toHaveCount(1);
  await expect(items).toContainText("Ship Axiom");
  await page.getByRole("button", { name: "All" }).click();
  await expect(items).toHaveCount(2);
  // Filtering is local state, so it is not among the actions.
  await expect(history).toHaveText([/^add/, /^toggle/, /^remove/]);

  // Advanced extension: time travel.
  await page.getByRole("button", { name: /Restore the state after add/ }).click();
  await expect(items).toContainText(["Write tests", "Read docs", "Ship Axiom"]);
  await expect(summary(page)).toHaveText("2 active of 3");
  await expect(history.last()).toHaveText("@restore()");
});

test("rejects blank titles", async ({ page }) => {
  await page.goto(url);
  await add(page, "   ");
  await expect(summary(page)).toHaveText("1 active of 2");
});

test("keeps list elements while filtering", async ({ page }) => {
  await page.goto(url);
  const readDocs = page.locator("main li", { hasText: "Read docs" });
  await readDocs.evaluate((element) => ((element as any).marked = true));
  await page.getByRole("button", { name: "Completed" }).click();
  await expect(page.locator("main li")).toHaveCount(1);
  await page.getByRole("button", { name: "All" }).click();
  await expect(page.locator("main li")).toHaveCount(2);
  expect(await readDocs.evaluate((element) => (element as any).marked)).toBe(true);
});

test("restores persisted tasks after a reload, and survives corrupt data", async ({ page }) => {
  await page.goto(url);
  await add(page, "Persist me");
  await expect(summary(page)).toHaveText("2 active of 3");
  await page.reload();
  await expect(summary(page)).toHaveText("2 active of 3");
  await expect(page.getByLabel("Persist me", { exact: true })).toBeVisible();
  await page.evaluate(() => localStorage.setItem("axiom-todos", '{"version":1,"state":{"tasks":[{"id":1}]}}'));
  await page.reload();
  await expect(summary(page)).toHaveText("1 active of 2");
});

test("shows hostile titles as text", async ({ page }) => {
  await page.goto(url);
  const title = `<img src=x onerror="window.pwned=1"><script>window.pwned=1</script>`;
  await add(page, title);
  await expect(page.getByLabel(title, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => [(window as any).pwned, document.querySelectorAll("main img").length])).toEqual([undefined, 0]);
});

test("works with the keyboard alone", async ({ page }) => {
  await page.goto(url);
  await tabTo(page, "#title");
  await page.keyboard.type("Typed");
  await page.keyboard.press("Enter");
  await expect(summary(page)).toHaveText("2 active of 3");
  await tabTo(page, "li:last-of-type input");
  await page.keyboard.press("Space");
  await expect(summary(page)).toHaveText("1 active of 3");
  await expect(page.getByLabel("Typed", { exact: true })).toBeFocused();
  await tabTo(page, "li:last-of-type button");
  await page.keyboard.press("Enter");
  await expect(summary(page)).toHaveText("1 active of 2");
});

test("has no detectable accessibility problems, and loads devtools only on request", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => scripts.push(request.url()));
  await page.goto(url);
  await expectAccessible(page);
  expect(scripts.filter((script) => script.includes("devtools"))).toEqual([]);
});
