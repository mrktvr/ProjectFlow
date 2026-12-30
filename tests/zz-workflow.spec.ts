import { test, expect, type Page } from "@playwright/test";
const base = "/projects/p1/tasks";
async function sign(p: Page, name: string, password: string) {
  await p.goto(base);
  await p.getByText(name, { exact: true }).first().click();
  await p.getByLabel("Demo password").fill(password);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(p.getByRole("searchbox")).toBeVisible();
  await expect(p.locator("a.row").first()).toBeVisible();
}
async function out(p: Page) {
  await p.getByLabel("Sign out", { exact: true }).click();
  await expect(p.getByText("Sign in")).toBeVisible();
}
async function shot(p: Page, name: string) {
  await p.evaluate(() => document.fonts.ready);
  if (process.env.CAPTURE)
    await p.screenshot({ path: "docs/" + name + ".png" });
}
test("Manager creates and edits a dated task; assignee completes it; reports reflect the update; manager deletes it", async ({
  page: p,
}) => {
  await sign(p, "Max Reed", "summit2");
  const totals = async () => {
    const r = await p.request.get("/api/reports");
    expect(r.status()).toBe(200);
    return (await r.json()).find((x: { id: string }) => x.id === "p1");
  };
  const baseline = await totals();
  await p.getByRole("button", { name: "New task", exact: true }).click();
  let d = p.getByRole("dialog");
  await d
    .getByLabel("Title", { exact: true })
    .fill("Prepare handover checklist");
  await d
    .getByLabel("Description", { exact: true })
    .fill("Review release risks and attach an acceptance checklist.");
  await d.getByLabel("Assignee", { exact: true }).selectOption("lea");
  await d.getByLabel("Priority", { exact: true }).selectOption("high");
  await d.getByLabel("Due date", { exact: true }).fill("2020-01-02");
  await shot(p, "create");
  await d.getByRole("button", { name: "Create task", exact: true }).click();
  await expect(d).toHaveCount(0);
  const created = await totals();
  expect(created.counts.todo).toBe(baseline.counts.todo + 1);
  expect(created.overdue).toBe(baseline.overdue + 1);
  const q = p.getByRole("searchbox");
  await q.fill("Prepare handover checklist");
  await expect(p.getByText("1 result", { exact: true })).toBeVisible();
  await p.getByLabel("Filter priority").selectOption("high");
  await p.getByLabel("Filter assignee").selectOption("lea");
  await expect(p).toHaveURL(/priority=high/);
  await expect(
    p.getByText("Prepare handover checklist", { exact: true }),
  ).toBeVisible();
  await shot(p, "filters");
  await p.getByText("Prepare handover checklist", { exact: true }).click();
  await d.getByRole("button", { name: "Edit details", exact: true }).click();
  await d
    .getByLabel("Title", { exact: true })
    .fill("Prepare release checklist");
  await d.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(d).toHaveCount(0);
  await q.fill("Prepare release checklist");
  await expect(
    p.getByText("Prepare release checklist", { exact: true }),
  ).toBeVisible();
  await out(p);
  await sign(p, "Lea Park", "summit3");
  await expect(
    p.getByRole("button", { name: "New task", exact: true }),
  ).toHaveCount(0);
  await q.fill("Prepare release checklist");
  await expect(
    p.getByText("Prepare release checklist", { exact: true }),
  ).toBeVisible();
  await p.getByText("Prepare release checklist", { exact: true }).click();
  await expect(
    d.getByRole("button", { name: "Edit details", exact: true }),
  ).toHaveCount(0);
  await expect(
    d.getByRole("button", { name: "Delete task", exact: true }),
  ).toHaveCount(0);
  await d.getByLabel("Status", { exact: true }).selectOption("done");
  await d.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect(
    p.locator("a.row").filter({ hasText: "Prepare release checklist" }),
  ).toContainText("Done");
  await out(p);
  await sign(p, "Max Reed", "summit2");
  await p.getByRole("link", { name: "Reports", exact: true }).click();
  await expect(p.getByText("Project reports")).toBeVisible();
  await expect(p.getByText(/overdue/i).first()).toBeVisible();
  const completed = await totals();
  expect(completed.counts.done).toBe(baseline.counts.done + 1);
  expect(completed.overdue).toBe(baseline.overdue);
  await shot(p, "reports");
  await p.getByRole("link", { name: "Website redesign", exact: true }).click();
  await q.fill("Prepare release checklist");
  await expect(
    p.getByText("Prepare release checklist", { exact: true }),
  ).toBeVisible();
  await p.getByText("Prepare release checklist", { exact: true }).click();
  await d.getByRole("button", { name: "Delete task", exact: true }).click();
  await d.getByRole("button", { name: "Confirm delete", exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect(
    p.getByText("No matching tasks", { exact: false }),
  ).toBeVisible();
  expect((await totals()).counts).toEqual(baseline.counts);
});
test("Projects can be created, renamed, archived and restored by Manager", async ({
  page: p,
}) => {
  await sign(p, "Max Reed", "summit2");
  let d = p.getByRole("dialog");
  await p.getByRole("button", { name: "New project", exact: true }).click();
  await d.getByLabel("Project name").fill("Defense rehearsal");
  await d
    .getByLabel("Description", { exact: true })
    .fill("Practice the new task lifecycle.");
  await d.getByRole("button", { name: "Create project", exact: true }).click();
  await expect(
    p.getByRole("heading", { name: "Defense rehearsal", exact: true }),
  ).toBeVisible();
  await p.getByRole("button", { name: "Edit project", exact: true }).click();
  await d.getByLabel("Project name").fill("Rehearsal workspace");
  await d.getByRole("button", { name: "Save project", exact: true }).click();
  await expect(
    p.getByRole("heading", { name: "Rehearsal workspace", exact: true }),
  ).toBeVisible();
  await p.getByRole("button", { name: "Edit project", exact: true }).click();
  await d.getByRole("button", { name: "Archive project", exact: true }).click();
  await d.getByRole("button", { name: "Confirm archive", exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect(
    p.getByRole("button", { name: "New task", exact: true }),
  ).toHaveCount(0);
  await p.getByRole("button", { name: "Edit project", exact: true }).click();
  await d.getByRole("button", { name: "Restore project", exact: true }).click();
  await expect(
    p.getByRole("button", { name: "New task", exact: true }),
  ).toBeVisible();
});
test("Only administrator can change a role and the next sign-in respects it", async ({
  page: p,
}) => {
  await sign(p, "Aya Kim", "summit1");
  await p.getByRole("link", { name: "Access", exact: true }).click();
  await p.getByLabel("Role for Lea Park", { exact: true }).selectOption("Manager");
  const changed = p.waitForResponse(
    (r) =>
      r.url().endsWith("/api/access/lea") && r.request().method() === "PATCH",
  );
  await p.getByRole("button", { name: "Save role for Lea Park" }).click();
  expect((await changed).status()).toBe(200);
  await expect(
    p.getByRole("button", { name: "Save role for Lea Park" }),
  ).toBeDisabled();
  await expect(p.getByLabel("Role for Lea Park", { exact: true })).toHaveValue("Manager");
  await shot(p, "roles-change");
  await out(p);
  await sign(p, "Lea Park", "summit3");
  await expect(
    p.getByRole("link", { name: "Reports", exact: true }),
  ).toBeVisible();
  await expect(
    p.getByRole("link", { name: "Access", exact: true }),
  ).toHaveCount(0);
  await out(p);
  await sign(p, "Aya Kim", "summit1");
  await p.getByRole("link", { name: "Access", exact: true }).click();
  await p.getByLabel("Role for Lea Park", { exact: true }).selectOption("Regular User");
  await p.getByRole("button", { name: "Save role for Lea Park" }).click();
  await expect(p.getByLabel("Role for Lea Park", { exact: true })).toHaveValue("Regular User");
});
