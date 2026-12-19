import { expect, expectAccessible, requests, tabTo, test } from "./helpers";

const url = "http://localhost:5173";

test("searches, and reflects the query in the URL", async ({ page }) => {
  await page.goto(`${url}/products`);
  await expect(page.locator("main li")).toHaveCount(3);
  await expect(page.locator("#count")).toHaveText("0");
  await page.getByLabel("Search").fill("mug");
  await expect(page.locator("main li")).toHaveCount(1);
  await expect(page.locator("main li")).toContainText("Mug");
  await expect(page).toHaveURL(`${url}/products?q=mug`);
  await page.reload();
  await expect(page.getByLabel("Search")).toHaveValue("mug");
  await expect(page.locator("main li")).toHaveCount(1);
  await page.getByLabel("Search").fill("zzz");
  await expect(page.getByText("No products match.")).toBeVisible();
  await page.getByLabel("Search").fill("");
  await expect(page.locator("main li")).toHaveCount(3);
  await expect(page).toHaveURL(`${url}/products`);
});

test("fills the cart across pages, and follows back and forward", async ({ page }) => {
  await page.goto(url);
  await expect(page).toHaveURL(`${url}/products`);
  await page.getByRole("link", { name: "Mug" }).click();
  await expect(page.getByRole("heading", { name: "Mug" })).toBeVisible();
  await expect(page).toHaveURL(`${url}/products/p1`);
  await page.getByRole("button", { name: "Add to cart" }).dblclick();
  await page.getByRole("link", { name: "Products" }).click();
  await page.getByRole("link", { name: "Notebook" }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.locator("#count")).toHaveText("3");
  await page.goBack();
  await expect(page.locator("main li")).toHaveCount(3);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Mug" })).toBeVisible();
  await page.goForward();
  await page.goForward();
  await expect(page.getByRole("heading", { name: "Notebook" })).toBeVisible();

  await page.getByRole("link", { name: /Cart/ }).click();
  await expect(page.locator("#subtotal")).toHaveText("32.00");
  await page.getByRole("button", { name: "One more Notebook" }).click();
  await expect(page.locator("#subtotal")).toHaveText("40.00");
  await page.getByRole("button", { name: "One less Notebook" }).click();
  await page.getByRole("button", { name: "Remove Mug" }).click();
  await expect(page.locator("#subtotal")).toHaveText("8.00");
  await expect(page.locator("#count")).toHaveText("1");
});

test("opens and refreshes deep links, unknown products and unknown pages", async ({ page }) => {
  await page.goto(`${url}/products/p2`);
  await expect(page.getByRole("heading", { name: "Notebook" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Notebook" })).toBeVisible();
  await page.goto(`${url}/products/nope`);
  await expect(page.getByRole("heading", { name: "Product not found" })).toBeVisible();
  await page.goto(`${url}/nowhere`);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page).toHaveURL(`${url}/nowhere`);
});

test("shows the latest search when an older response arrives last", async ({ page }) => {
  await page.goto(`${url}/products`);
  await expect(page.locator("main li")).toHaveCount(3);
  await page.evaluate(() => window.mockApi.delay("q=mug", 900));
  await page.getByLabel("Search").fill("mug");
  await expect.poll(() => requests(page)).toContain("GET /api/products?q=mug");
  await page.getByLabel("Search").fill("bag");
  await expect(page.locator("main li")).toHaveText([/Bag/]);
  await page.waitForTimeout(1000);
  await expect(page.locator("main li")).toHaveText([/Bag/]);
});

test("sends one request for quick typing", async ({ page }) => {
  await page.goto(`${url}/products`);
  await expect(page.locator("main li")).toHaveCount(3);
  await page.getByLabel("Search").pressSequentially("note", { delay: 20 });
  await expect(page.locator("main li")).toHaveText([/Notebook/]);
  expect(await requests(page)).toEqual(["GET /api/products", "GET /api/products?q=note"]);
});

test("offers a retry after a failure", async ({ page }) => {
  await page.goto(`${url}/products/p1`);
  await expect(page.getByRole("heading", { name: "Mug" })).toBeVisible();
  await page.evaluate(() => window.mockApi.fail("/api/products", 500));
  await page.getByRole("link", { name: "Products" }).click();
  await expect(page.getByRole("alert")).toHaveText("Products are unavailable.");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator("main li")).toHaveCount(3);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("ignores a detail request that was left pending", async ({ page }) => {
  await page.goto(`${url}/products`);
  await expect(page.locator("main li")).toHaveCount(3);
  await page.evaluate(() => window.mockApi.delay("/products/p1", 300));
  await page.getByRole("link", { name: "Mug" }).click();
  await expect(page.getByText("Loading…")).toBeVisible();
  await page.getByRole("link", { name: /Cart/ }).click();
  await page.waitForTimeout(400);
  await expect(page.getByRole("heading", { name: "Cart" })).toBeVisible();
  await expect(page).toHaveTitle("Cart (0)");
});

test("leaves modified clicks to the browser", async ({ page, context }) => {
  await page.goto(`${url}/products`);
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "Mug" }).click({ modifiers: ["ControlOrMeta"] });
  await expect((await opened).getByRole("heading", { name: "Mug" })).toBeVisible();
  await expect(page).toHaveURL(`${url}/products`);
});

test("works with the keyboard, and has no detectable accessibility problems", async ({ page }) => {
  await page.goto(`${url}/products`);
  await expectAccessible(page);
  await tabTo(page, 'main a[href="/products/p1"]');
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Mug" })).toBeVisible();
  await expect(page.locator("main")).toBeFocused();
  await tabTo(page, "main button");
  await page.keyboard.press("Enter");
  await expect(page.locator("#count")).toHaveText("1");
  await page.getByRole("link", { name: /Cart/ }).click();
  await expect(page.locator("#subtotal")).toBeVisible();
  await expectAccessible(page);
});
