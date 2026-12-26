import { expect, test } from "@playwright/test";

// The first row is the column headings
const HEADINGS = 1;

test("opens on the ticket list, full of sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tickets" })).toHaveAttribute("aria-current", "page");
  await expect.poll(() => page.getByRole("row").count()).toBeGreaterThan(100);
});

test("search, filters and sorting work together and survive a refresh", async ({ page }) => {
  await page.goto("/");
  const rows = page.getByRole("row");
  await page.getByRole("searchbox").fill("tomas");
  await expect(rows.filter({ hasText: "Tallgrass Foods" })).not.toHaveCount(0);
  await expect(rows.filter({ hasNotText: "Tomás Reyes" })).toHaveCount(HEADINGS);

  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("group", { name: "Status" }).getByRole("button", { name: /^Open/ }).click();
  await page.getByLabel("Priority", { exact: true }).selectOption("High");
  await page.getByRole("button", { name: "Subject" }).click();

  const check = async () => {
    await expect(rows.filter({ hasNotText: /Open.*High/ })).toHaveCount(HEADINGS);
    const subjects = await page.locator("tbody td:nth-child(2)").allInnerTexts();
    expect(subjects.length).toBeGreaterThan(1);
    expect(subjects).toEqual(subjects.toSorted((a, b) => a.localeCompare(b, "en")));
  };
  await check();
  await page.reload();
  await check();
});

test("a new ticket is still there after a refresh", async ({ page }) => {
  await page.goto("/?status=Solved");
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  await dialog
    .getByLabel("Customer", { exact: true })
    .selectOption("Ruth Adeyemi, Ironwood Joinery");
  await dialog.getByLabel("Subject").fill("Label printer is out of line");
  await dialog.getByLabel("Customer's message").fill("Every label prints slightly too low.");
  await dialog.getByLabel("Priority").selectOption("Urgent");
  await dialog.getByLabel("Assignee").selectOption("Theo Brandt");
  await dialog.getByRole("button", { name: "Add ticket" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status")).toContainText("added for Ironwood Joinery");
  await page.reload();
  const first = page.getByRole("row").nth(HEADINGS);
  for (const text of [
    "Label printer is out of line",
    "Ruth Adeyemi",
    "New",
    "Urgent",
    "Theo Brandt",
  ]) {
    await expect(first).toContainText(text);
  }
});

test("cancelling a new ticket adds nothing", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New ticket" }).click();
  await page.getByLabel("Subject").fill("Never mind");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("cell", { name: "Never mind" })).toHaveCount(0);
});
