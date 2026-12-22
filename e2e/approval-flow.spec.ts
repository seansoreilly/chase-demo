import { test, expect, type Page } from "@playwright/test";

async function runAgentInDemoMode(page: Page) {
  await page.goto("/");
  await page.getByTestId("reset-button").click();
  await page.getByTestId("mode-demo").click();
  await page.getByTestId("run-agent-button").click();
  await expect(page.getByTestId("run-agent-button")).toBeEnabled({
    timeout: 15_000,
  });
}

test("approving a draft without risk flags updates status and audit log", async ({
  page,
}) => {
  await runAgentInDemoMode(page);

  const cards = page.locator('[data-testid^="draft-card-"]');
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);

  // Find a card with no risk-flag acknowledgement checkbox — approve should
  // be immediately clickable.
  let target = null;
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);
    const testId = await card.getAttribute("data-testid");
    const draftId = testId?.replace("draft-card-", "");
    const ackCheckbox = page.getByTestId(`risk-ack-${draftId}`);
    if ((await ackCheckbox.count()) === 0) {
      target = { card, draftId };
      break;
    }
  }

  test.skip(target === null, "No unflagged draft in this demo run");
  if (!target) return;

  const approveButton = page.getByTestId(`approve-${target.draftId}`);
  await expect(approveButton).toBeEnabled();
  await approveButton.click();

  await expect(page.getByTestId(`draft-status-${target.draftId}`)).toHaveText(
    "approved",
  );
  await expect(page.getByTestId("audit-log")).toContainText("approved");

  const sendButton = page.getByTestId(`send-${target.draftId}`);
  await expect(sendButton).toBeEnabled();
  await sendButton.click();

  await expect(page.getByTestId(`draft-status-${target.draftId}`)).toHaveText(
    "sent",
  );
  await expect(page.getByTestId("audit-log")).toContainText("Simulated");
});

test("a flagged draft requires risk acknowledgement before approval", async ({
  page,
}) => {
  await runAgentInDemoMode(page);

  const cards = page.locator('[data-testid^="draft-card-"]');
  const count = await cards.count();

  let target = null;
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);
    const testId = await card.getAttribute("data-testid");
    const draftId = testId?.replace("draft-card-", "");
    const ackCheckbox = page.getByTestId(`risk-ack-${draftId}`);
    if ((await ackCheckbox.count()) > 0) {
      target = { card, draftId };
      break;
    }
  }

  test.skip(target === null, "No flagged draft in this demo run");
  if (!target) return;

  const approveButton = page.getByTestId(`approve-${target.draftId}`);
  await expect(approveButton).toBeDisabled();

  await page.getByTestId(`risk-ack-${target.draftId}`).check();
  await expect(approveButton).toBeEnabled();

  await approveButton.click();
  await expect(page.getByTestId(`draft-status-${target.draftId}`)).toHaveText(
    "approved",
  );
});

test("editing a flagged draft does not bypass the risk acknowledgement", async ({
  page,
}) => {
  await runAgentInDemoMode(page);

  const ack = page.locator('[data-testid^="risk-ack-"]').first();
  const draftId = (await ack.getAttribute("data-testid"))?.replace(
    "risk-ack-",
    "",
  );
  const sendButton = page.getByTestId(`send-${draftId}`);

  await page.getByTestId(`draft-body-${draftId}`).fill("Edited body");
  await page.getByTestId(`draft-body-${draftId}`).blur();
  await expect(page.getByTestId(`draft-status-${draftId}`)).toHaveText(
    "edited",
  );
  await expect(sendButton).toBeDisabled();

  await page.getByTestId(`risk-ack-${draftId}`).check();
  await expect(sendButton).toBeEnabled();
});

test("reset restores the pristine demo state", async ({ page }) => {
  await runAgentInDemoMode(page);

  await expect(
    page.locator('[data-testid^="draft-card-"]').first(),
  ).toBeVisible();

  await page.getByTestId("reset-button").click();

  await expect(page.getByTestId("draft-queue")).toContainText(
    "No drafts yet.",
  );
  await expect(page.getByTestId("audit-log")).toContainText(
    "No activity yet.",
  );
});
