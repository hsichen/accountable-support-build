import { expect, test } from "@playwright/test";

test("a ticket opens from the list, is answered and solved, and survives a refresh", async ({
  page,
}) => {
  await page.goto("/?status=New&assignee_id=none");
  const row = page.locator("tbody tr").first();
  const subject = await row.getByRole("link").innerText();
  // Anywhere on the row opens the ticket. Force, because the link covers the cell.
  await row.getByRole("cell").nth(2).click({ force: true });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(subject);

  await page.getByLabel("Assignee").selectOption("Theo Brandt");
  await expect(page.getByText("Written as Theo Brandt")).toBeVisible();

  const composer = page.getByRole("form", { name: "Add to the conversation" });
  const add = async (kind: string, text: string, button: string) => {
    await composer.getByRole("button", { name: kind, exact: true }).click();
    await composer.getByRole("textbox").fill(text);
    await composer.getByRole("button", { name: button }).click();
    await expect(composer.getByRole("textbox")).toHaveValue("");
  };
  const firstAnswered = page.getByText("First answered").locator("..");
  await add("Internal note", "Looks like the old router.", "Add note");
  await expect(firstAnswered).toContainText("Not yet");
  await add("Reply", "Please restart the router.\n\nThen try again.", "Add reply");
  await expect(firstAnswered).not.toContainText("Not yet");
  await add("Customer's answer", "That fixed it, thank you.", "Add answer");
  await page.getByLabel("Priority").selectOption("Low");
  await page.getByLabel("Status").selectOption("Solved");

  const check = async () => {
    const items = page.getByRole("list", { name: "Conversation" }).getByRole("listitem");
    for (const [index, text] of [
      "Assigned to Theo Brandt",
      /Theo Brandt.*Internal note.*Looks like the old router\./,
      /Theo Brandt.*Reply.*Please restart the router\./,
      /Customer.*That fixed it, thank you\./,
      /Priority changed from \w+ to Low/,
      "Status changed from New to Solved",
    ].entries()) {
      await expect(items.nth(index + 1)).toContainText(text);
    }
    await expect(page.getByLabel("Status")).toHaveValue("Solved");
  };
  await check();
  await page.reload();
  await check();

  await page.getByRole("link", { name: "Back to tickets" }).click();
  await expect(page).toHaveURL("/?status=New&assignee_id=none");
  await expect(page.getByRole("button", { name: /^New \d/ })).toBeVisible();
  await expect(page.getByRole("link", { name: subject, exact: true })).toHaveCount(0);
});

test("a ticket opens at the top of its page", async ({ page }) => {
  await page.goto("/");
  const link = page.locator("tbody tr").nth(80).getByRole("link");
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect(page.getByRole("list", { name: "Conversation" })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a ticket number that doesn't exist says so", async ({ page }) => {
  await page.goto("/tickets/99999");
  await expect(page.getByRole("heading", { name: "Ticket not found" })).toBeVisible();
});
