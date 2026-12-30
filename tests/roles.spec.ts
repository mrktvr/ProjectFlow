import { test, expect, type Page } from "@playwright/test";
const tasks = "/projects/p1/tasks";
async function login(p: Page, name: string, password: string) {
  await p.goto(tasks);
  if (name === "Aya Kim" && p.viewportSize()?.width === 1280)
    await shot(p, "login");
  await p.getByText(name, { exact: true }).first().click();
  await p.locator("[type=password]").fill(password);
  await p.getByText("Sign in").click();
  await p.getByText("Build navigation").waitFor({ timeout: 5000 });
}
async function shot(p: Page, name: string) {
  await p.evaluate(() => document.fonts.ready);
  if (process.env.CAPTURE)
    await p.screenshot({ path: "docs/" + name + ".png" });
}
test("Administrator sees the full board, permissions and reports", async ({
  page: p,
}) => {
  await login(p, "Aya Kim", "summit1");
  await expect(p.locator("a.row")).toHaveCount(8);
  await shot(p, "board");
  await p.getByText("Access", { exact: true }).click();
  await expect(p.getByText("Workspace access")).toBeVisible();
  await p.getByLabel("Role for Lea Park", { exact: true }).waitFor();
  await shot(p, "access");
  await p.getByText("Reports", { exact: true }).click();
  await expect(p.getByText("Project reports")).toBeVisible();
});
test("Manager can open reports but not permissions", async ({ page: p }) => {
  await login(p, "Max Reed", "summit2");
  await p.goto("/reports");
  await expect(p.getByText("Project reports")).toBeVisible();
  await expect(p.getByRole("link", { name: "Access" })).toHaveCount(0);
  await p.goto("/access");
  await expect(p.getByText("Access denied")).toBeVisible();
  await shot(p, "denied");
});
test("Regular user searches, retries, restores a deep link and updates own task", async ({
  page: p,
}) => {
  await login(p, "Lea Park", "summit3");
  await p.getByText("Simulate error").click();
  await p.getByText("Retry").click();
  await p.getByText("Build navigation").waitFor();
  let count = 0;
  p.on("request", (r) => {
    if (r.url().includes("/api/" + tasks.slice(1) + "?q=")) count++;
  });
  await p.getByRole("searchbox").pressSequentially("navigation", { delay: 20 });
  await expect(p.getByText("1 result", { exact: true })).toBeVisible();
  expect(count).toBe(1);
  await p.getByRole("button", { name: "In progress", exact: true }).click();
  await p.getByText("Build navigation").click();
  await expect(p.getByRole("dialog")).toContainText("Build navigation");
  await p.reload();
  const d = p.getByRole("dialog");
  await expect(d).toContainText("Build navigation");
  await shot(p, "detail");
  await d.getByLabel("Status", { exact: true }).selectOption("done");
  await d.getByText("Save changes").click();
  await expect(p.getByText("No matching tasks")).toBeVisible();
  await expect(p.getByRole("searchbox")).toHaveValue("navigation");
  await expect(
    p.getByRole("button", { name: "In progress", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await p.goto(tasks + "/t1");
  await expect(d).toContainText("Task unavailable");
  for (const path of ["/access", "/reports"]) {
    await p.goto(path);
    await expect(p.getByText("Access denied")).toBeVisible();
  }
  await p.getByLabel("Sign out").click();
  await expect(p.getByText("Sign in")).toBeVisible();
});
test("Mobile layout and paging", async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await login(p, "Aya Kim", "summit1");
  await p.getByLabel("Next page").click();
  await expect(p.getByText(/Page 2 of/)).toBeVisible();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await shot(p, "mobile");
  await p.getByRole("button", { name: "Done", exact: true }).click();
  await expect(p.locator("a.row").first()).toBeVisible();
  await expect(p.getByText(/Page 1 of/)).toBeVisible();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("A bookmarked detail prompts for login and keeps its project and filters", async ({
  page: p,
}) => {
  const path = tasks + "/t2?q=homepage&status=done";
  await p.goto(path);
  await p.getByText("Max Reed", { exact: true }).first().click();
  await p.locator("[type=password]").fill("summit2");
  await p.getByText("Sign in").click();
  await expect(p.getByRole("dialog")).toContainText("Design homepage");
  await p.keyboard.press("Escape");
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await expect(p.getByRole("searchbox")).toHaveValue("homepage");
  await expect(
    p.getByRole("button", { name: "Done", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await p.getByText("Mobile app", { exact: true }).first().click();
  await expect(p.getByRole("searchbox")).toHaveValue("");
  await expect(p).toHaveURL(/projects\/p2\/tasks$/);
});
test("Back and Forward reopen the same filtered dialog", async ({
  page: p,
}) => {
  await login(p, "Max Reed", "summit2");
  await p.getByRole("button", { name: "Done", exact: true }).click();
  await p.getByText("Design homepage").click();
  await expect(p.getByRole("dialog")).toContainText("Design homepage");
  await p.goBack();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await expect(p).toHaveURL(/tasks\?status=done$/);
  await p.goForward();
  await expect(p.getByRole("dialog")).toContainText("Design homepage");
  await expect(p).toHaveURL(/tasks\/t2\?status=done$/);
});
test("Failed logout retains user and allows a confirmed retry", async ({
  page: p,
}) => {
  await login(p, "Lea Park", "summit3");
  await p.route("**/api/session", (r) => r.abort(), { times: 1 });
  await p.getByLabel("Sign out", { exact: true }).click();
  await expect(p.getByRole("alert")).toContainText("Sign-out not confirmed");
  await expect(p.getByText("Build navigation")).toBeVisible();
  await shot(p, "logout-error");
  await p.getByRole("button", { name: "Retry sign out" }).click();
  await expect(p.getByText("Sign in")).toBeVisible();
  await p.reload();
  await expect(p.getByText("Sign in")).toBeVisible();
});
test("Invalid filter returns 400 and resets the URL", async ({ page: p }) => {
  await login(p, "Max Reed", "summit2");
  const bad = p.waitForResponse(
    (r) => r.url().includes("/api/projects/p1/tasks?") && r.status() === 400,
  );
  await p.goto(tasks + "?status=broken&q=nav&page=3");
  await bad;
  await expect(p.getByText("Retry", { exact: true })).toHaveCount(0);
  await p.getByText("Reset filters").click();
  await expect(p).toHaveURL(/projects\/p1\/tasks$/);
  await expect(p.getByRole("searchbox")).toHaveValue("");
  await expect(p.locator("a.row")).toHaveCount(8);
});
test("Concurrent editors receive 409 and reload the saved version", async ({
  page: p,
}) => {
  await login(p, "Max Reed", "summit2");
  const other = await p.context().newPage();
  for (const page of [p, other]) {
    await page.goto(tasks + "/t2");
    await expect(page.getByRole("dialog")).toContainText("Design homepage");
  }
  const dialog = p.getByRole("dialog");
  await dialog.getByLabel("Status", { exact: true }).selectOption("todo");
  const second = other.getByRole("dialog");
  await second
    .getByLabel("Status", { exact: true })
    .selectOption("in_progress");
  await second.getByText("Save changes").click();
  await expect(second).toHaveCount(0);
  const response = p.waitForResponse((r) => r.request().method() === "PATCH");
  await dialog.getByText("Save changes").click();
  expect((await response).status()).toBe(409);
  await expect(dialog.getByRole("alert")).toContainText("Task changed");
  await shot(p, "conflict");
  await dialog.getByText("Reload", { exact: true }).click();
  await expect(dialog.getByLabel("Status", { exact: true })).toHaveValue(
    "in_progress",
  );
  await other.close();
});
