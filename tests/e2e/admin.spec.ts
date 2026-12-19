import { type Page } from "@playwright/test";
import { expect, expectAccessible, requests, tabTo, test } from "./helpers";

const url = "http://localhost:5174";
const signIn = async (page: Page, role = "Editor") => {
  await page.getByLabel(role).check();
  await page.getByRole("button", { name: "Sign in" }).click();
};
const editSam = async (page: Page) => {
  await page.goto(`${url}/dashboard/users/u2/edit`);
  await signIn(page);
  await expect(page.getByLabel("Name")).toHaveValue("Sam");
};
const puts = async (page: Page) => (await requests(page)).filter((request) => request.startsWith("PUT")).length;

test("keeps the layout while navigating between summary and list", async ({ page }) => {
  await page.goto(url);
  await expect(page).toHaveURL(`${url}/dashboard`);
  await expect(page.locator("#total")).toHaveText("2");
  await expect(page.locator("#active")).toHaveText("1");
  await page.locator("header").evaluate((element) => ((element as any).marked = true));
  await page.getByRole("link", { name: "Users" }).click();
  await expect(page.locator("tbody tr")).toHaveText([/Alex.*Active/s, /Sam.*Inactive/s]);
  await page.getByRole("link", { name: "Summary" }).click();
  await expect(page.locator("#total")).toHaveText("2");
  expect(await page.locator("header").evaluate((element) => (element as any).marked)).toBe(true);
  expect(await requests(page)).toEqual(["GET /api/users"]);
});

test("redirects editing without permission, while the service refuses independently", async ({ page }) => {
  await page.goto(`${url}/dashboard/users/u2/edit`);
  await expect(page).toHaveURL(`${url}/sign-in?next=%2Fdashboard%2Fusers%2Fu2%2Fedit`);
  expect(await requests(page)).toEqual([]);
  const write = (token?: string) =>
    page.evaluate(
      async (token) =>
        (await window.mockApi.fetch(new Request("/api/users/u2", { method: "PUT", body: JSON.stringify({ name: "X", email: "x@x" }), headers: token ? { authorization: `Bearer ${token}` } : {} }))).status,
      token,
    );
  expect(await write()).toBe(403);
  expect(await write("mock-viewer-token")).toBe(403);
  await signIn(page, "Viewer");
  await expect(page).toHaveURL(/sign-in/);
});

test("validates, saves once, and updates the list and summary", async ({ page }) => {
  await editSam(page);
  await page.getByLabel("Name").fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("#name-error")).toHaveText("Required");
  await expect(page.getByLabel("Name")).toBeFocused();
  await expect(page.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
  expect(await puts(page)).toBe(0);

  await page.evaluate(() => window.mockApi.delay("PUT", 400));
  await page.getByLabel("Name").fill("Samuel");
  await page.getByLabel("Active").check();
  await page.locator("form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(page.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await expect(page).toHaveURL(`${url}/dashboard/users`);
  await expect(page.locator("tbody tr").nth(1)).toHaveText(/Samuel.*Active/s);
  expect(await puts(page)).toBe(1);
  await page.getByRole("link", { name: "Summary" }).click();
  await expect(page.locator("#active")).toHaveText("2");
});

test("keeps edits after server validation and server failure", async ({ page }) => {
  await editSam(page);
  await page.getByLabel("Email").fill("alex@example.test");
  await page.keyboard.press("Enter");
  await expect(page.locator("#email-error")).toHaveText("Another user has this email");
  await expect(page.getByLabel("Email")).toHaveValue("alex@example.test");
  await expect(page.getByLabel("Email")).toBeFocused();

  await page.evaluate(() => window.mockApi.fail("PUT", 500));
  await page.getByLabel("Email").fill("sam2@example.test");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toContainText("Saving failed");
  await expect(page.getByLabel("Email")).toHaveValue("sam2@example.test");
  const before = await puts(page);
  await page.waitForTimeout(300);
  expect(await puts(page)).toBe(before);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("tbody")).toContainText("sam2@example.test");
});

test("resets, and a late response does not touch a page that was left", async ({ page }) => {
  await editSam(page);
  await expect(page.getByRole("button", { name: "Reset" })).toBeDisabled();
  await page.getByLabel("Name").fill("Changed");
  await page.getByLabel("Active").check();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByLabel("Name")).toHaveValue("Sam");
  await expect(page.getByLabel("Active")).not.toBeChecked();

  await page.evaluate(() => window.mockApi.delay("PUT", 300));
  await page.getByLabel("Name").fill("Late");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Summary" }).click();
  await page.waitForTimeout(450);
  await expect(page).toHaveURL(`${url}/dashboard`);
  await page.getByRole("button", { name: "Refresh" }).click();
  await page.getByRole("link", { name: "Users" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
});

test("applies the current permission to deep links, back and forward", async ({ page }) => {
  await editSam(page);
  await page.reload();
  await expect(page.getByLabel("Name")).toHaveValue("Sam");
  await page.getByRole("link", { name: "Users" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.goBack();
  await expect(page.getByLabel("Name")).toHaveValue("Sam");
  await page.goForward();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goBack();
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await page.goto(`${url}/nowhere`);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("recovers from a failed list", async ({ page }) => {
  await page.goto(`${url}/sign-in`);
  await page.evaluate(() => window.mockApi.fail("GET /api/users", 500));
  await page.getByRole("link", { name: "Back to the dashboard" }).click();
  await expect(page.getByRole("alert")).toContainText("could not be loaded");
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.locator("#total")).toHaveText("2");
});

test("explains state changes without exposing the token", async ({ page }) => {
  await page.goto(`${url}/sign-in?devtools`);
  await expect(page.getByRole("region", { name: "Session history" })).toBeVisible();
  await page.evaluate(() => window.mockApi.fail("GET /api/users", 500));
  await signIn(page);
  await expect(page.getByRole("region", { name: "Users history" }).locator("code")).toHaveText(["loading()", "failed()"]);
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("region", { name: "Users history" }).locator("code").last()).toHaveText(/^loaded\(/);
  await expect(page.getByRole("region", { name: "Session history" })).toContainText('"token":"[redacted]"');
  expect(await page.locator("body").innerText()).not.toContain("mock-editor-token");
});

test("works with the keyboard, and has no detectable accessibility problems", async ({ page }) => {
  await page.goto(`${url}/dashboard/users/u2/edit`);
  await expectAccessible(page);
  await tabTo(page, "[value=viewer]");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Name")).toHaveValue("Sam");
  await expectAccessible(page);
  await tabTo(page, "#name");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Keyboard");
  await page.keyboard.press("Enter");
  await expect(page.locator("tbody")).toContainText("Keyboard");
  await expectAccessible(page);
});
