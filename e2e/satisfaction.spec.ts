import { expect, test } from "@playwright/test";

test("a customer's rating is kept and shows in the ticket list", async ({ page, request }) => {
  const { tickets } = await (await request.get("/api/tickets?status=Solved")).json();
  const { id } = tickets.find((ticket: { rating: unknown }) => !ticket.rating);

  await page.goto(`/satisfaction/${id}`);
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("heading", { name: "How did we do?" })).toBeVisible();

  await page.getByRole("radio", { name: "4 out of 5" }).check();
  await page.getByLabel("Comment").fill("Sorted before lunch.");
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your rating" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("img", { name: "4 out of 5" })).toBeVisible();

  await page.goto("/?status=Solved");
  const row = page.getByRole("row").filter({ hasText: String(id) });
  await expect(row.getByRole("img", { name: "4 out of 5" })).toBeVisible();
  await expect(row).toContainText("Sorted before lunch.");
});
