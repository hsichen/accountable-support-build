import { expect, test } from "@playwright/test";

test("breached tickets can be filtered, and the filter survives a refresh", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator("tbody tr");
  await expect(rows.filter({ hasText: "close to its target" })).not.toHaveCount(0);
  await expect(rows.filter({ hasNotText: "Breached by" })).not.toHaveCount(0);

  await page.getByRole("button", { name: "Breached only" }).click();
  await expect(rows.filter({ hasNotText: "Breached by" })).toHaveCount(0);
  await expect(rows).not.toHaveCount(0);
  await page.reload();
  await expect(rows).not.toHaveCount(0);
  await expect(rows.filter({ hasNotText: "Breached by" })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows.filter({ hasNotText: "Breached by" })).not.toHaveCount(0);
});

test("a new ticket starts with the targets for its priority", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  await dialog.getByLabel("Customer", { exact: true }).selectOption("Ben Adler, Quarry Lane Brewing");
  await dialog.getByLabel("Subject").fill("Label templates are missing");
  await dialog.getByLabel("Customer's message").fill("The list of templates is empty.");
  await dialog.getByLabel("Priority").selectOption("High");
  // Assigned, so it isn't among the untouched tickets that other tests look for
  await dialog.getByLabel("Assignee").selectOption("Theo Brandt");
  await dialog.getByRole("button", { name: "Add ticket" }).click();

  const row = page.getByRole("row").filter({ hasText: "Label templates are missing" });
  await expect(row).toContainText("3h 59m left");
  await expect(row).toContainText("23h 59m left");

  // On the ticket's page they follow its priority, and the first reply meets its target
  await row.getByRole("link").click();
  const targets = page.getByRole("region", { name: "Targets" });
  await expect(targets).toContainText("23h 59m left");
  await page.getByLabel("Priority").selectOption("Urgent");
  await expect(targets).toContainText("3h 59m left");
  await expect(targets).not.toContainText("Met");
  await page.getByRole("textbox", { name: "Reply" }).fill("We're looking into it.");
  await page.getByRole("button", { name: "Add reply" }).click();
  await expect(targets).toContainText("Met");
});
