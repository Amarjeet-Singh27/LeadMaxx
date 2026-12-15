import { test, expect, type Page } from "@playwright/test";
async function login(page: Page, name = "cro") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("422"))
      errors.push(m.text());
  });
  page.on("requestfailed", (r) => {
    if (!r.failure()?.errorText.includes("ERR_ABORTED")) errors.push(r.url());
  });
  page.on("response", (r) => {
    if (
      r.status() >= 400 &&
      !(r.url().endsWith("/studio") && r.status() === 422)
    )
      errors.push(r.status() + " " + r.url());
  });
  await page.goto("/");
  await page.getByLabel("Email").fill(name + "@astar.test");
  await page.getByLabel("Password").fill(process.env.DEMO_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("td").first()).toBeVisible();
  return errors;
}
const shot = async (page: Page, name: string) => {
  if (process.env.WRITE_EVIDENCE === "1")
    await page.screenshot({ path: "docs/screenshots/" + name + ".png" });
};
async function logout(page: Page, errors: string[]) {
  await page.getByText("Sign out").click();
  await expect(page.getByText("Welcome back")).toBeVisible();
  expect(errors).toEqual([]);
}
test("CRO charts, dates, reports, simulation, agents and learning", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors = await login(page);
  const go = async (p: string) => {
    await page.locator('a[href="/' + p + '"]').click();
    await expect(page.locator("article h1")).toBeVisible();
  };
  await expect(page.locator(".recharts-area-curve").first()).toBeVisible();
  await shot(page, "overview");
  await page.getByLabel("Attribution").selectOption("last");
  await page.getByLabel("From").fill("2025-12-01");
  await expect(page.getByText("Channel performance")).toBeVisible();
  await go("insights");
  await expect(page.getByText("Financial insights")).toBeVisible();
  await go("payback");
  await expect(
    page.getByText("Recovery by cohort", { exact: false }),
  ).toBeVisible();
  await shot(page, "payback");
  await go("studio");
  const prompt = page.locator("input[name=prompt]");
  await prompt.fill("Monthly profit");
  await page.getByText("Run analysis").click();
  await expect(page.getByRole("alert")).toContainText("Unsupported");
  await prompt.fill("Show monthly marketing spend versus revenue");
  await page.getByText("Run analysis").click();
  await expect(page.locator("td").first()).toBeVisible();
  await shot(page, "studio");
  await go("team");
  await expect(page.getByText("Atlas AI", { exact: true })).toBeVisible();
  await shot(page, "team");
  await go("crm");
  await page.getByText("Run", { exact: true }).click();
  await expect(page.locator("pre").first()).toContainText("Local simulation");
  await page.getByText("Push qualified lead").click();
  await expect(page.locator("pre").last()).toContainText("simulation:");
  await page.locator("select[name=action]").selectOption("pull");
  await page.getByText("Run", { exact: true }).click();
  await expect(page.locator("pre").first()).toContainText("updated");
  await go("agents");
  await page.locator("input[name=name]").fill("Browser QA");
  await page.getByText("Create key").click();
  const agent = page.getByRole("row").filter({ hasText: "Browser QA" });
  await agent.getByText("Revoke").click();
  await expect(agent).toContainText("Revoked");
  await go("learning");
  await page.getByText("Learn from outcomes").click();
  await expect(page.locator("pre")).toContainText("Won minus lost");
  await shot(page, "learning");
  await page.getByText("Restore", { exact: true }).last().click();
  await expect(page.locator("pre")).toContainText("Rollback");
  await go("audit");
  await expect(page.locator("td").first()).toBeVisible();
  await logout(page, errors);
});
test("Marketing Ops full navigation, filtering, downloads and assignment", async ({
  page,
}) => {
  const errors = await login(page, "ops");
  await expect(page.locator("nav a")).toHaveCount(5);
  await page.locator('a[href="/insights"]').click();
  await expect(page.getByText("Financial insights")).toBeVisible();
  await page.locator('a[href="/campaigns"]').click();
  await page.locator("input[name=name]").fill("QA roadshow");
  await page.getByText("Save campaign").click();
  await expect(page.getByText("QA roadshow")).toBeVisible();
  await page.locator('a[href="/sources"]').click();
  await page.getByText("Preview sync").click();
  await page.getByText("Confirm valid rows").click();
  await expect(page.getByText(/Import completed/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByText("offline-spend.xlsx").click();
  expect((await download).suggestedFilename()).toBe("offline-spend.xlsx");
  await page.locator('a[href="/leads"]').click();
  await page.getByText("Next", { exact: true }).click();
  await expect(page.getByText(/Page 2/)).toBeVisible();
  await page.getByText("Previous", { exact: true }).click();
  await page.getByLabel("sort").selectOption("name");
  await page.getByLabel("channel").selectOption("Meta Ads");
  await expect(page.locator("tbody tr").first()).toContainText("Meta Ads");
  await page.getByLabel("stage").selectOption("BOFU");
  await expect(page.locator("tbody tr").first()).toContainText("BOFU");
  await shot(page, "leads");
  const search = page.getByLabel("Search leads");
  await search.fill("no-such-person-qa");
  await expect(page.getByText("No records in this view.")).toBeVisible();
  await search.fill("");
  const exportFile = page.waitForEvent("download");
  await page.getByText("Export Excel").click();
  expect((await exportFile).suggestedFilename()).toBe("leads.xlsx");
  await page.locator("td a").first().click();
  await page.locator("select[name=owner]").selectOption({ index: 1 });
  await page.getByText("Assign", { exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await shot(page, "detail");
  await logout(page, errors);
});
test("rep mobile loading, own lead edit, personal team and logout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let loaded = false;
  await page.route("**/api/v1/leads?*", async (route) => {
    await page.getByText("Loading…").waitFor();
    loaded = true;
    await route.continue();
  });
  const errors = await login(page, "mira");
  expect(loaded).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await shot(page, "mobile");
  await page.locator("td a").first().click();
  await expect(page.getByText("Assign", { exact: true })).toHaveCount(0);
  await page.locator("select[name=status]").selectOption("Contacted");
  await page.getByText("Update status").click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.getByLabel("Toggle navigation").click();
  await page.locator('a[href="/team"]').click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByLabel("Toggle navigation").click();
  await logout(page, errors);
});
