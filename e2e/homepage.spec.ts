import { test, expect } from "@playwright/test";

test("homepage renders the Chase header", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Chase", { exact: true })).toBeVisible();
  await expect(
    page.getByText("AR follow-up agent — human-in-the-loop demo"),
  ).toBeVisible();
});

test("homepage renders KPIs and the invoice table", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("kpi-row")).toBeVisible();
  await expect(page.getByText("Total overdue")).toBeVisible();
  await expect(page.getByText("Overdue invoices")).toBeVisible();
  await expect(page.getByText("Oldest overdue")).toBeVisible();
  await expect(page.getByText("Flagged")).toBeVisible();

  const table = page.getByTestId("invoice-table");
  await expect(table).toBeVisible();
  // Seed data ships 12 overdue invoices; verify at least one row renders.
  await expect(table.getByText("INV-1045")).toBeVisible();
});
