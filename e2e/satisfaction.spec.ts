import { expect, test } from "@playwright/test";

test("a customer's rating is kept and shows on the ticket and in the list", async ({ page, request }) => {
  const { tickets } = await (await request.get("/api/tickets?status=Solved")).json();
  const { id } = tickets.find((ticket: { rating: unknown }) => !ticket.rating);

  await page.goto(`/tickets/${id}`);
  const panel = page.getByRole("region", { name: "Customer satisfaction" });
  const link = panel.getByRole("link");
  await expect(link).toHaveText(new RegExp(`/satisfaction/${id}$`));
  await page.goto((await link.getAttribute("href"))!);
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("heading", { name: "How did we do?" })).toBeVisible();

  await page.getByRole("radio", { name: "4 out of 5" }).check();
  await page.getByLabel("Comment").fill("Sorted before lunch.");
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your rating" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("img", { name: "4 out of 5" })).toBeVisible();

  await page.goto(`/tickets/${id}`);
  await expect(panel.getByRole("img", { name: "4 out of 5" })).toBeVisible();
  await expect(panel).toContainText("Sorted before lunch.");

  await page.goto("/?status=Solved");
  const row = page.getByRole("row").filter({ hasText: String(id) });
  await expect(row.getByRole("img", { name: "4 out of 5" })).toBeVisible();
  await expect(row).toContainText("Sorted before lunch.");
});
