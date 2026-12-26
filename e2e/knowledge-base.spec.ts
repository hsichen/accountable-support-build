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

test("an article linked from a ticket shows on both, and can be unlinked", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog", { name: "New ticket" });
  await dialog
    .getByLabel("Customer", { exact: true })
    .selectOption("Sam Carter, Harbor & Pine");
  await page.getByLabel("Subject").fill("Visitors want Wi-Fi");
  await page.getByLabel("Customer's message").fill("Can guests get online?");
  await page.getByRole("button", { name: "Add ticket" }).click();
  await page.getByRole("link", { name: "Visitors want Wi-Fi" }).click();

  const panel = page.getByRole("region", { name: "Help articles" });
  await panel.getByRole("button", { name: "Link an article" }).click();
  await panel.getByRole("searchbox").fill("guest");
  await panel.getByRole("button", { name: "Link Set up guest Wi-Fi" }).click();
  const link = panel.getByRole("link", { name: "Set up guest Wi-Fi" });
  await expect(link).toBeVisible();
  await page.reload();

  const [article] = await Promise.all([page.waitForEvent("popup"), link.click()]);
  await article.getByRole("link", { name: "Visitors want Wi-Fi" }).click();
  await expect(article.getByRole("heading", { name: "Visitors want Wi-Fi" })).toBeVisible();

  await panel.getByRole("button", { name: "Unlink Set up guest Wi-Fi" }).click();
  await expect(panel.getByText("No articles linked yet.")).toBeVisible();
  await page.reload();
  await expect(panel.getByText("No articles linked yet.")).toBeVisible();
});
