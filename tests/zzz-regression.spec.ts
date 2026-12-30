import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import type { Project } from "../shared/domain";

const origin = "http://127.0.0.1:4193";
const headers = { Origin: origin, "Content-Type": "application/json" };
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function login(api: APIRequestContext, id: string, password: string) {
  const res = await api.post("/api/session", {
    headers,
    data: { id, password },
  });
  expect(res.status()).toBe(200);
}
async function create(
  admin: APIRequestContext,
  name: string,
): Promise<Project> {
  const res = await admin.post("/api/projects", { headers, data: { name } });
  expect(res.status()).toBe(201);
  return res.json();
}
async function change(
  admin: APIRequestContext,
  project: Project,
  fields: Partial<Project>,
): Promise<Project> {
  const res = await admin.patch("/api/projects/" + project.id, {
    headers,
    data: { ...fields, version: project.version },
  });
  expect(res.status()).toBe(200);
  return res.json();
}
async function focus(page: Page) {
  const refresh = page.waitForResponse(
    (r) => r.url().endsWith("/api/projects") && r.request().method() === "GET",
  );
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  expect((await refresh).status()).toBe(200);
}
// The request fixture has its own cookie jar, separate from the Manager's page.
test.beforeEach(async ({ page, request }) => {
  await login(page.request, "max", "summit2");
  await login(request, "aya", "summit1");
});
test("QA-08 | Reports opens a new project from another session without F5", async ({
  page,
  request,
}) => {
  await page.goto("/projects/p1/tasks");
  await expect(button(page, "New task")).toBeVisible();
  const project = await create(request, "New from another session");
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await page
    .locator(".reports")
    .getByRole("link", { name: /New from another session/ })
    .click();
  await expect(page).toHaveURL(origin + "/projects/" + project.id + "/tasks");
  await expect(page.getByRole("heading", { name: project.name })).toBeVisible();
  await expect(page.locator("aside")).toContainText(project.name);
  await page.goto("/projects/p999999/tasks");
  await expect(page.getByText("Page not found")).toBeVisible();
});
test("QA-09 | Focus reflects archive and restore without losing the search", async ({
  page,
  request,
}) => {
  const project = await create(request, "Archive by admin");
  await page.goto("/projects/" + project.id + "/tasks?q=sample");
  await expect(button(page, "New task")).toBeVisible();
  const archived = await change(request, project, { archived: true });
  await focus(page);
  await expect(button(page, "New task")).toHaveCount(0);
  await expect(page.getByText("Archived project · read only")).toBeVisible();
  await change(request, archived, { archived: false });
  await focus(page);
  await expect(button(page, "New task")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("sample");
});
test("QA-09 | An archive 409 refreshes the board and retains the draft", async ({
  page,
  request,
}) => {
  const project = await create(request, "Archived during draft");
  await page.goto("/projects/" + project.id + "/tasks/new");
  const d = page.getByRole("dialog");
  await d.getByLabel("Title").fill("Still here");
  const archived = await change(request, project, { archived: true });
  await button(page, "Create task").click();
  await expect(d.getByRole("alert")).toContainText("409");
  await expect(button(page, "Create task")).toBeDisabled();
  await expect(d.getByLabel("Title")).toHaveValue("Still here");
  await expect(button(page, "New task")).toHaveCount(0);
  await change(request, archived, { archived: false });
  await focus(page);
  await expect(button(page, "Create task")).toBeEnabled();
  await button(page, "Create task").click();
  await expect(d).toHaveCount(0);
  await expect(page.locator("a.row")).toContainText("Still here");
});
for (const kind of ["create", "edit", "status", "delete"]) {
  test(
    "QA-10 | Esc and Close are blocked on " +
      kind +
      " until a delayed 500 is visible",
    async ({ page }) => {
      const creating = kind === "create";
      await page.goto("/projects/p1/tasks/" + (creating ? "new" : "t1"));
      const d = page.getByRole("dialog");
      if (kind === "edit") await button(page, "Edit details").click();
      if (creating || kind === "edit")
        await d.getByLabel("Title").fill("Draft preserved");
      if (kind === "status")
        await d.getByLabel("Status", { exact: true }).selectOption("todo");
      if (kind === "delete") await button(page, "Delete task").click();
      const method = creating ? "POST" : kind === "delete" ? "DELETE" : "PATCH";
      const path = "/api/projects/p1/tasks" + (creating ? "" : "/t1");
      let release!: () => void;
      const gate = new Promise<void>((r) => {
        release = r;
      });
      await page.route("**" + path, async (route) => {
        if (route.request().method() !== method) return route.continue();
        await gate;
        await route.fulfill({
          status: 500,
          json: { error: "Simulated save failure" },
        });
      });
      const started = page.waitForRequest(
        (r) => r.url().endsWith(path) && r.method() === method,
      );
      await button(
        page,
        creating
          ? "Create task"
          : kind === "delete"
            ? "Confirm delete"
            : "Save changes",
      ).click();
      await started;
      try {
        await expect(button(page, "Close")).toBeDisabled();
        await page.keyboard.press("Escape");
        await expect(d).toBeVisible();
      } finally {
        release();
      }
      await expect(d.getByRole("alert")).toContainText(
        "Simulated save failure",
      );
      await expect(button(page, "Close")).toBeEnabled();
      if (creating || kind === "edit")
        await expect(d.getByLabel("Title")).toHaveValue("Draft preserved");
      if (kind === "status")
        await expect(d.getByLabel("Status", { exact: true })).toHaveValue(
          "todo",
        );
      await page.keyboard.press("Escape");
      await expect(d).toHaveCount(0);
    },
  );
}
test("QA-11 | Project editor keeps its original version on focus, reloads and saves after 409", async ({
  page,
  request,
}) => {
  const project = await create(request, "Shared draft");
  await page.goto("/projects/" + project.id + "/tasks");
  await button(page, "Edit project").click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Description").fill("Second draft");
  await change(request, project, { name: "First editor saved" });
  await focus(page);
  await expect(
    page.getByRole("heading", { name: "First editor saved" }),
  ).toBeVisible();
  await expect(d.getByLabel("Project name")).toHaveValue("Shared draft");
  await button(page, "Save project").click();
  await expect(d.getByRole("alert")).toContainText("409");
  await expect(d.getByLabel("Description")).toHaveValue("Second draft");
  await expect(button(page, "Save project")).toBeDisabled();
  if (process.env.CAPTURE)
    await page.screenshot({ path: "docs/project-conflict.png" });
  await button(page, "Reload").click();
  await expect(d.getByLabel("Project name")).toHaveValue("First editor saved");
  await d.getByLabel("Description").fill("Reviewed");
  await button(page, "Save project").click();
  await expect(d).toHaveCount(0);
  const list: Project[] = await (await request.get("/api/projects")).json();
  expect(list.find((p) => p.id === project.id)).toMatchObject({
    name: "First editor saved",
    description: "Reviewed",
    version: 3,
  });
});

test("QA-14 | Unbroken project text fits the board and Reports cards", async ({
  page,
  request,
}) => {
  const name = "W".repeat(120);
  const description = "X".repeat(200);
  const response = await request.post("/api/projects", {
    headers,
    data: { name, description },
  });
  expect(response.status()).toBe(201);
  const { id }: Project = await response.json();
  for (const screen of ["board", "reports"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      screen === "board" ? "/projects/" + id + "/tasks" : "/reports",
    );
    const root =
      screen === "board"
        ? page.locator(".board-hero")
        : page.locator(".reports a").filter({ hasText: name });
    await expect(
      root.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    if (screen === "board")
      await expect(root.locator("p")).toHaveText(description);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [390, 320, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      // A clipped card may overflow even if the page itself fits.
      const sizes = await root.evaluate((box) => {
        const targets = [
          document.documentElement,
          box,
          ...box.querySelectorAll("h1, h2, p"),
        ];
        return targets.map((el) => ({
          tag: el.tagName,
          available: el.clientWidth,
          content: el.scrollWidth,
        }));
      });
      console.log("QA-14", screen, width, JSON.stringify(sizes));
      for (const { tag, available, content } of sizes) {
        expect
          .soft(content, screen + " " + width + "px " + tag)
          .toBeLessThanOrEqual(available);
      }
    }
  }
});
