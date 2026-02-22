import { test, expect } from "@playwright/test";

test.describe("Approvals and dashboard flow", () => {
  test("unauthenticated visit to /approvals redirects to login", async ({ page }) => {
    await page.goto("/approvals");
    await expect(page).toHaveURL(/\/login/);
  });

  test("unauthenticated visit to /overview redirects to login", async ({ page }) => {
    await page.goto("/overview");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login → approvals page shows inbox or empty state (requires TEST_USER_EMAIL and TEST_USER_PASSWORD)", async ({
    page,
  }) => {
    const email = process.env["TEST_USER_EMAIL"];
    const password = process.env["TEST_USER_PASSWORD"];
    test.skip(!email || !password, "Set TEST_USER_EMAIL and TEST_USER_PASSWORD to run authenticated flow");
    if (!email || !password) return;

    await page.goto("/login");
    await expect(page.getByPlaceholder(/email/i)).toBeVisible();
    await page.getByPlaceholder(/email/i).fill(email);
    await page.getByRole("button", { name: /use password instead/i }).click();
    await page.getByPlaceholder(/password/i).fill(password);
    await page.getByRole("button", { name: /sign in with password/i }).click();

    await expect(page).toHaveURL(/\/(approvals|overview)/, { timeout: 15000 });
    await page.goto("/approvals");
    await expect(page).toHaveURL(/\/approvals/);
    await expect(
      page.getByRole("heading", { name: /pending approvals|inbox/i }).or(page.getByText(/no approvals/i))
    ).toBeVisible({ timeout: 10000 });

    const approveBtn = page.getByRole("button", { name: /^approve$/i }).first();
    if (await approveBtn.isVisible()) {
      await approveBtn.click();
      await expect(page.getByText(/sent|done|executing/i)).toBeVisible({ timeout: 5000 });
    }
  });
});
