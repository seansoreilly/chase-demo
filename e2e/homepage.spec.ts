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

  const kpiRow = page.getByTestId("kpi-row");
  await expect(kpiRow).toBeVisible();
  await expect(kpiRow.getByText("Total overdue")).toBeVisible();
  await expect(kpiRow.getByText("Overdue invoices")).toBeVisible();
  await expect(kpiRow.getByText("Oldest overdue")).toBeVisible();
  await expect(kpiRow.getByText("Flagged")).toBeVisible();

  const table = page.getByTestId("invoice-table");
  await expect(table).toBeVisible();
  // Seed data ships 12 overdue invoices; verify at least one row renders.
  await expect(table.getByText("INV-1045")).toBeVisible();
});
