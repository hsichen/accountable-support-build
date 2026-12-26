import { expect, test, type Page } from "@playwright/test";

const chart = (page: Page, title: string) => page.getByRole("region", { name: title });

/** Add up a column of numbers in a chart's table. */
async function total(page: Page, title: string, column: number): Promise<number> {
  const card = chart(page, title);
  await card.getByRole("button", { name: "Show table" }).click();
  const cells = await card.locator(`tbody tr > :nth-child(${column})`).allInnerTexts();
  await card.getByRole("button", { name: "Show chart" }).click();
  return cells.reduce((sum, cell) => sum + Number(cell), 0);
}

test("shows every chart, and explains a week under the pointer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(chart(page, "Ticket volume").locator(".recharts-bar-rectangle path")).not.toHaveCount(0);
  await expect(chart(page, "SLA breaches").locator(".recharts-bar-rectangle path")).not.toHaveCount(0);
  await expect(chart(page, "Satisfaction").locator(".recharts-line-curve")).toBeVisible();
  await expect(chart(page, "Time to reply and to solve").getByText("Urgent")).toHaveCount(2);

  const volume = chart(page, "Ticket volume");
  await volume.locator("svg.recharts-surface").first().hover();
  await expect(volume.getByText(/^Week of/)).toBeVisible();
});

test("matches the tickets, and counts a new one", async ({ page, request }) => {
  const { tickets, status_counts } = await (await request.get("/api/tickets")).json();
  await page.goto("/dashboard");
  await expect(chart(page, "Ticket volume")).toBeVisible();
  expect(await total(page, "Ticket volume", 2)).toBe(tickets.length);
  expect(await total(page, "Ticket volume", 3)).toBe(status_counts.Solved);

  const { contact } = tickets[0];
  const data = { subject: "Door sensor offline", message: "It stopped today.", contact_id: contact.id };
  expect((await request.post("/api/tickets", { data })).status()).toBe(201);
  await page.reload();
  await expect(chart(page, "Ticket volume")).toBeVisible();
  expect(await total(page, "Ticket volume", 2)).toBe(tickets.length + 1);
});
