import { test, expect } from "@playwright/test";

// These browser tests intercept all API traffic and never contact an application database.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/csrf")) return route.fulfill({ json: { csrfToken: "test-csrf" } });
    if (path.endsWith("/auth/login")) return route.fulfill({ status: 401, json: { error: { message: "Invalid credentials." } } });
    return route.fulfill({ status: 401, json: { error: { message: "Unauthorized" } } });
  });
});

test("landing navigation and registration form validation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Plan around capacity/i })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("link", { name: "Build my day" }).click();
  await expect(page.getByRole("heading", { name: "Give work room to move." })).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("Name")).toBeFocused();
  expect(await page.locator("form").evaluate((form: HTMLFormElement) => form.checkValidity())).toBe(false);
});

test("failed login preserves user input and displays the API error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("browser-test@example.invalid");
  await page.getByLabel("Password").fill("incorrect-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Invalid credentials.");
  await expect(page.getByLabel("Email")).toHaveValue("browser-test@example.invalid");
  await expect(page.getByLabel("Password")).toHaveValue("incorrect-password");
});

for (const path of ["/app/tasks", "/app/board", "/app/calendar", "/app/settings"]) test(`unauthenticated users cannot open ${path}`, async ({ page }) => {
  await page.goto(path);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
});
