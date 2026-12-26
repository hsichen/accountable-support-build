import { expect, test } from "@playwright/test";

test("articles can be found by searching and by category", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Knowledge base" }).click();
  const articles = page.getByRole("main").getByRole("listitem");
  await expect.poll(() => articles.count()).toBeGreaterThan(10);

  await page.getByRole("button", { name: /^Networks/ }).click();
  await expect(articles.filter({ hasNotText: "Networks" })).toHaveCount(0);
  await page.getByRole("searchbox").fill("GUEST");
  await expect(articles).toHaveCount(1);
  await page.reload();
  await expect(articles).toHaveCount(1);
  await page.getByRole("link", { name: "Set up guest Wi-Fi" }).click();
  await expect(page.getByRole("heading", { name: "Set up guest Wi-Fi" })).toBeVisible();
});

test("an article can be written and edited, and is still there after a refresh", async ({
  page,
}) => {
  await page.goto("/articles");
  await page.getByRole("link", { name: "New article" }).click();
  await page.getByLabel("Title").fill("Replace a label printer roll");
  await page.getByLabel("Category").fill("Printers");
  await page.getByLabel("Text").fill("Use 80 mm rolls.\n\n1. Open the lid.\n2. Drop the roll in.");
  await page.getByRole("button", { name: "Add article" }).click();
  await expect(page.getByRole("heading", { name: "Replace a label printer roll" })).toBeVisible();
  await expect(page.getByRole("article").getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("No tickets use this article yet.")).toBeVisible();

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Title").fill("Change a label printer roll");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Change a label printer roll" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Change a label printer roll" })).toBeVisible();
  await expect(page.getByText("Use 80 mm rolls.")).toBeVisible();

  await page.getByRole("link", { name: "Knowledge base" }).first().click();
  await expect(page.getByRole("link", { name: "Change a label printer roll" })).toBeVisible();
});
