import { test, expect } from "@playwright/test";

test.describe("Login", () => {
  test("login page shows sign-in form and redirects unauthenticated users", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /AUTOPILOT/i })).toBeVisible();
    await expect(page.getByPlaceholder(/email/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in|magic link|password/i })).toBeVisible();
  });

  test("visiting dashboard without auth redirects to login", async ({ page }) => {
    await page.goto("/overview");
    await expect(page).toHaveURL(/\/login/);
  });
});
