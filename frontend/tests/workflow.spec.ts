import { test, expect } from "@playwright/test";
test("CRO evaluation journey", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email").fill("cro@astar.test");
  await page.getByLabel("Password").fill(process.env.DEMO_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Channel performance")).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "test-results/overview.png" });
  await page.getByLabel("Attribution").selectOption("first");
  await expect(page.getByText("Channel performance")).toBeVisible();
  await page.getByText("Connections & imports").click();
  await page
    .locator("input[type=file]")
    .setInputFiles("sample-data/sample-leads.xlsx");
  await page.getByText("Preview upload").click();
  await expect(page.getByText(/4 rows · 0 invalid/)).toBeVisible();
  await page.getByText("Confirm valid rows").click();
  await expect(page.getByText(/Import completed/)).toBeVisible();
  await page.getByText("Unified leads").click();
  await page.locator("td a").first().click();
  await expect(page.getByText("Marketing history")).toBeVisible();
  for (const [p, check] of [
    ["Prompt studio", "Deterministic interpreter"],
    ["Investment planner", "Conservative"],
    ["Budget allocation", "Next quarter"],
  ]) {
    await page.getByRole("link", { name: p }).click();
    await page.getByText("Run analysis").click();
    await expect(page.getByText(check, { exact: false }).first()).toBeVisible();
  }
});
test("rep navigation and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Email").fill("mira@astar.test");
  await page.getByLabel("Password").fill(process.env.DEMO_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("td a").first()).toBeVisible();
  await expect(page.getByText("Executive overview")).toHaveCount(0);
});
