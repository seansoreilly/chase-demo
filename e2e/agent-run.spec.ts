import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  // Start from a clean slate in case a previous test left localStorage state.
  await page.getByTestId("reset-button").click();
});

test("running the agent in demo mode populates the draft queue", async ({
  page,
}) => {
  await page.getByTestId("mode-demo").click();
  await expect(page.getByTestId("mode-demo")).toHaveAttribute(
    "aria-checked",
    "true",
  );

  await page.getByTestId("run-agent-button").click();

  // Wait for the run to finish: button re-enables and label reverts.
  await expect(page.getByTestId("run-agent-button")).toBeEnabled({
    timeout: 15_000,
  });
  await expect(page.getByTestId("run-agent-button")).toHaveText("Run agent");

  const queue = page.getByTestId("draft-queue");
  await expect(queue).toBeVisible();
  await expect(queue.getByText("No drafts yet.")).toHaveCount(0);

  // At least one draft card should be present.
  await expect(
    page.locator('[data-testid^="draft-card-"]').first(),
  ).toBeVisible();

  // The agent run should have logged at least one audit event.
  await expect(page.getByTestId("audit-log")).toContainText(/agent/i);
});
