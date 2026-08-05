import { test, expect } from "@playwright/test";

test("homepage renders the Chase header", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Chase", { exact: true })).toBeVisible();
  await expect(
    page.getByText("AR follow-up agent — human-in-the-loop demo"),
  ).toBeVisible();
});
