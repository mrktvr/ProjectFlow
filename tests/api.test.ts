import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { makeApp } from "../server/index.ts";
import { workspace, read } from "../src/store.ts";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm, rename, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const app = makeApp(0);
let url: string;
before(async () => {
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  url = "http://127.0.0.1:" + (app.address() as AddressInfo).port;
});
after(() => {
  app.close();
});
function request(
  path: string,
  cookie = "",
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  return fetch(url + "/api/" + path, {
    method,
    headers: { cookie, origin: url, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
async function sign(id: string, n: number) {
  const result = await request("session", "", {
    id,
    password: "summit" + n,
    role: "Administrator",
  });
  assert.equal(result.status, 200);
  return result.headers.get("set-cookie")!.split(";")[0];
}
const base = "projects/p1/tasks";
test("Guest and invalid credentials are rejected", async () => {
  for (const key of [base, "reports", "access"])
    assert.equal((await request(key)).status, 401);
  assert.equal(
    (await request("session", "", { id: "aya", password: "no" })).status,
    401,
  );
});
test("Role matrix and explicit logout", async () => {
  for (const [i, id] of ["aya", "max", "lea"].entries()) {
    const c = await sign(id, i + 1);
    assert.equal((await request("access", c)).status, i === 0 ? 200 : 403);
    assert.equal((await request("reports", c)).status, i < 2 ? 200 : 403);
    assert.equal((await request(base, c)).status, 200);
    await request("session", c, undefined, "DELETE");
    assert.equal((await request(base, c)).status, 401);
  }
});
test("Scope applies to rows, counts and direct task reads and writes", async () => {
  const c = await sign("lea", 3),
    own = await (await request(base, c)).json();
  assert.ok(own.total > 0 && own.total < 3334);
  assert.ok(own.items.every((v: { owner: string }) => v.owner === "lea"));
  assert.equal(
    own.counts.todo + own.counts.in_progress + own.counts.done,
    own.total,
  );
  assert.equal((await request(base + "/t1", c)).status, 404);
  assert.equal(
    (await request(base + "/t1", c, { version: 1, status: "todo" }, "PATCH"))
      .status,
    404,
  );
  assert.equal((await request("projects/p2/tasks/t3", c)).status, 404);
  assert.equal((await request(base + "/t3", c)).status, 200);
});
test("Scope and filters across 10,000 records, failure and retry", async () => {
  const c = await sign("max", 2);
  const stats = await (await request("reports", c)).json();
  assert.equal(
    stats.reduce(
      (s: number, p: { counts: Record<string, number> }) =>
        s + Object.values(p.counts).reduce((a, b) => a + b, 0),
      0,
    ),
    10000,
  );
  assert.equal((await request(base + "?demoError=1", c)).status, 503);
  assert.equal(
    (await (await request(base + "?q=NAVIGATION&status=in_progress", c)).json())
      .total,
    1,
  );
  assert.equal((await (await request(base + "?q=zzz", c)).json()).total, 0);
  assert.equal((await request(base + "?status=broken", c)).status, 400);
});
test("Version check rejects stale changes", async () => {
  const c = await sign("lea", 3);
  const change = () =>
    request(base + "/t3", c, { version: 1, status: "done" }, "PATCH");
  assert.equal((await change()).status, 200);
  assert.equal((await change()).status, 409);
  assert.equal((await (await request(base + "/t3", c)).json()).status, "done");
});
test("Out-of-order success and failure cannot overwrite the latest result", () => {
  const arg = { slot: "list" as const, path: "tasks?q=a" },
    last = { ...arg, path: "tasks?q=ab" };
  const reduce = workspace.reducer;
  let s = reduce(undefined, read.pending("A", arg));
  s = reduce(s, read.pending("B", last));
  s = reduce(s, read.fulfilled([], "B", last));
  const result = reduce(
    reduce(s, read.fulfilled([], "A", arg)),
    read.rejected(new Error(), "A", arg),
  );
  assert.equal(result.entries.list?.status, "success");
  assert.equal(result.entries.list?.id, "B");
});
test("Manager creates a project and task, assignee sees it, updates status only", async () => {
  const manager = await sign("max", 2),
    user = await sign("lea", 3);
  assert.equal(
    (await request("projects", user, { name: "Forbidden" })).status,
    403,
  );
  const created = await request("projects", manager, {
    name: "Release planning",
    description: "QA project",
  });
  assert.equal(created.status, 201);
  const project = await created.json();
  assert.equal(project.archived, false);
  const path = "projects/" + project.id + "/tasks";
  const fields = {
    title: "Review release",
    description: "Check the launch",
    owner: "lea",
    priority: "high",
    status: "todo",
    dueDate: "2000-01-01",
  };
  assert.equal((await request(path, user, fields)).status, 403);
  const result = await request(path, manager, fields);
  assert.equal(result.status, 201);
  const task = await result.json();
  assert.equal(task.version, 1);
  const own = await (
    await request(path + "?owner=lea&priority=high&q=release", user)
  ).json();
  assert.deepEqual(own.items, [task]);
  assert.equal(
    (await request(path + "?owner=max", user).then((r) => r.json())).total,
    0,
  );
  assert.equal((await request(path + "?priority=broken", manager)).status, 400);
  assert.equal(
    (
      await request(
        path + "/" + task.id,
        user,
        { version: 1, title: "Escape", status: "done" },
        "PATCH",
      )
    ).status,
    403,
  );
  assert.equal(
    (await request(path + "/" + task.id, user, { version: 1 }, "DELETE"))
      .status,
    403,
  );
  const report = async () =>
    (await (await request("reports", manager)).json()).find(
      (p: { id: string }) => p.id === project.id,
    );
  const before = await report();
  assert.equal(before.overdue, 1);
  assert.equal(
    before.workload.find((p: { id: string }) => p.id === "lea").counts.todo,
    1,
  );
  assert.equal(
    (
      await request(
        path + "/" + task.id,
        user,
        { version: 1, status: "done" },
        "PATCH",
      )
    ).status,
    200,
  );
  const after = await report();
  assert.equal(after.overdue, 0);
  assert.equal(after.counts.done, 1);
  assert.equal(
    after.workload.find((p: { id: string }) => p.id === "lea").counts.done,
    1,
  );
  const edited = await request(
    path + "/" + task.id,
    manager,
    {
      version: 2,
      title: "Revised task",
      description: "Revised",
      owner: "max",
      priority: "medium",
      dueDate: "",
    },
    "PATCH",
  );
  assert.equal(edited.status, 200);
  assert.equal((await edited.json()).owner, "max");
  assert.equal((await request(path + "/" + task.id, user)).status, 404);
  assert.equal(
    (await request(path + "/" + task.id, manager, { version: 2 }, "DELETE"))
      .status,
    409,
  );
  assert.equal(
    (await request(path + "/" + task.id, manager, { version: 3 }, "DELETE"))
      .status,
    200,
  );
  assert.equal((await request(path + "/" + task.id, manager)).status, 404);
});

test("Project rename, archive and restore with write protection", async () => {
  const manager = await sign("max", 2),
    user = await sign("lea", 3);
  const result = await request("projects", manager, {
    name: "Archive sample",
    description: "",
  });
  assert.equal(result.status, 201);
  const project = await result.json(),
    path = "projects/" + project.id;
  const taskResult = await request(path + "/tasks", manager, {
    title: "Locked task",
    owner: "lea",
  });
  assert.equal(taskResult.status, 201);
  const task = await taskResult.json(),
    taskPath = path + "/tasks/" + task.id;
  assert.equal(
    (await request(path, user, { name: "Bad" }, "PATCH")).status,
    403,
  );
  assert.equal(
    (
      await request(
        path,
        manager,
        {
          name: "Archive sample revised",
          archived: true,
          version: project.version,
        },
        "PATCH",
      )
    ).status,
    200,
  );
  assert.equal((await request(taskPath, user)).status, 200);
  assert.equal(
    (await request(path + "/tasks", manager, { title: "New", owner: "lea" }))
      .status,
    409,
  );
  assert.equal(
    (await request(taskPath, user, { version: 1, status: "done" }, "PATCH"))
      .status,
    409,
  );
  assert.equal(
    (await request(taskPath, manager, { version: 1 }, "DELETE")).status,
    409,
  );
  assert.equal(
    (
      await request(
        path,
        manager,
        { archived: false, version: project.version + 1 },
        "PATCH",
      )
    ).status,
    200,
  );
  assert.equal(
    (await request(taskPath, user, { version: 1, status: "done" }, "PATCH"))
      .status,
    200,
  );
  const projects = await (await request("projects", manager)).json();
  assert.ok(
    projects.some(
      (p: { id: string; name: string; archived: boolean }) =>
        p.id === project.id &&
        p.name === "Archive sample revised" &&
        !p.archived,
    ),
  );
});

test("Only administrator can manage roles; changes apply to existing sessions", async () => {
  const admin = await sign("aya", 1),
    manager = await sign("max", 2);
  const rolePath = "access/max";
  assert.equal(
    (await request("access/lea", manager, { role: "Manager" }, "PATCH")).status,
    403,
  );
  assert.equal(
    (await request("access/aya", admin, { role: "Regular User" }, "PATCH"))
      .status,
    403,
  );
  assert.equal(
    (await request(rolePath, admin, { role: "Regular User" }, "PATCH")).status,
    200,
  );
  assert.equal(
    (await request("session", manager).then((r) => r.json())).role,
    "Regular User",
  );
  assert.equal((await request("reports", manager)).status, 403);
  assert.equal(
    (await request("projects", manager, { name: "Denied" })).status,
    403,
  );
  assert.equal(
    (await request("access/max", admin, { role: "Manager" }, "PATCH")).status,
    200,
  );
  assert.equal((await request("reports", manager)).status, 200);
  assert.equal(
    (await request("accounts").then((r) => r.json())).find(
      (p: { id: string }) => p.id === "max",
    ).role,
    "Manager",
  );
});

test("Task validation rejects invalid fields and leaves saved data intact", async () => {
  const admin = await sign("aya", 1);
  assert.equal((await request("projects/%zz/tasks", admin)).status, 400);
  assert.equal(
    (
      await fetch(url + "/api/" + base, {
        method: "POST",
        headers: {
          cookie: admin,
          origin: url,
          "content-type": "application/json",
        },
        body: "{",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await fetch(url + "/api/" + base, {
        method: "POST",
        headers: {
          cookie: admin,
          origin: "http://example.invalid",
          "content-type": "application/json",
        },
        body: JSON.stringify({ title: "Denied", owner: "lea" }),
      })
    ).status,
    403,
  );
  for (const fields of [
    { title: "", owner: "lea" },
    { title: "Good", owner: "missing" },
    { title: "Good", owner: "lea", dueDate: "2027-02-30" },
    { title: "Good", owner: "lea", priority: "urgent" },
    { title: "Good", owner: "lea", version: 9 },
    { title: "Good", owner: "lea", status: "bad" },
  ])
    assert.equal((await request(base, admin, fields)).status, 400);
  const original = await request(base + "/t1", admin).then((r) => r.json());
  assert.equal(
    (
      await request(
        base + "/t1",
        admin,
        { version: original.version, priority: "bad" },
        "PATCH",
      )
    ).status,
    400,
  );
  assert.deepEqual(
    await request(base + "/t1", admin).then((r) => r.json()),
    original,
  );
});
test("Persistent workspace survives restart; failed disk commit preserves prior state", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "projectflow-"));
  const file = join(directory, "state.json");
  let server = makeApp(0, file);
  const open = async () => {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    return "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  };
  let origin = "";
  const call = (
    path: string,
    cookie = "",
    data?: unknown,
    method = data ? "POST" : "GET",
  ) =>
    fetch(origin + "/api/" + path, {
      method,
      headers: { cookie, origin, "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  const login = async () => {
    const r = await call("session", "", { id: "aya", password: "summit1" });
    assert.equal(r.status, 200);
    return r.headers.get("set-cookie")!.split(";")[0];
  };
  const close = () =>
    new Promise<void>((ok, reject) =>
      server.close((err) => (err ? reject(err) : ok())),
    );
  try {
    origin = await open();
    let cookie = await login();
    const project = await call("projects", cookie, {
      name: "Persistent project",
    }).then((r) => r.json());
    const path = "projects/" + project.id + "/tasks";
    const created = await call(path, cookie, {
      title: "Persistent task",
      owner: "lea",
      priority: "high",
    }).then((r) => r.json());
    assert.equal(
      (await call("access/lea", cookie, { role: "Manager" }, "PATCH")).status,
      200,
    );
    assert.equal(
      (
        await call(
          "projects/" + project.id,
          cookie,
          { archived: true, version: project.version },
          "PATCH",
        )
      ).status,
      200,
    );
    await close();
    server = makeApp(0, file);
    origin = await open();
    assert.equal(await call("session", cookie).then((r) => r.json()), null);
    cookie = await login();
    const list = await call("projects", cookie).then((r) => r.json());
    assert.ok(
      list.some(
        (p: { id: string; archived: boolean; version: number }) =>
          p.id === project.id && p.archived && p.version === 2,
      ),
    );
    assert.deepEqual(
      await call(path + "/" + created.id, cookie).then((r) => r.json()),
      created,
    );
    assert.equal(
      (await call("accounts").then((r) => r.json())).find(
        (p: { id: string }) => p.id === "lea",
      ).role,
      "Manager",
    );

    // Force rename-over-directory failure and verify no in-memory partial write.
    const logged = t.mock.method(console, "error", () => {});
    const backup = file + ".bak";
    await rename(file, backup);
    await mkdir(file);
    assert.equal(
      (await call("projects", cookie, { name: "Must fail" })).status,
      500,
    );
    assert.deepEqual(
      await call("projects", cookie).then((r) => r.json()),
      list,
    );
    assert.equal(logged.mock.callCount(), 1);
    await rm(file, { recursive: true });
    await rename(backup, file);
    assert.equal(
      (await call("projects", cookie, { name: "Recovered" })).status,
      201,
    );
  } finally {
    if (server.listening) await close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("QA-11 | Stale project writes never undo another editor's changes", async () => {
  const a = await sign("aya", 1),
    m = await sign("max", 2);
  const project = await (
    await request("projects", m, { name: "Before edit" })
  ).json();
  assert.equal(project.version, 1);
  const path = "projects/" + project.id;
  const patch = (cookie: string, data: object) =>
    request(path, cookie, data, "PATCH");
  assert.equal((await patch(m, { name: "Missing version" })).status, 400);
  const first = await patch(a, { name: "Revision A", version: 1 });
  assert.equal(first.status, 200);
  assert.equal((await first.json()).version, 2);
  for (const fields of [
    { name: "Before edit", description: "Stale" },
    { archived: true },
  ]) {
    const stale = await patch(m, { ...fields, version: 1 });
    assert.equal(stale.status, 409);
    assert.equal((await stale.json()).reason, "stale-project");
  }
  const current = async () =>
    (await (await request("projects", m)).json()).find(
      (p: { id: string }) => p.id === project.id,
    );
  assert.deepEqual(await current(), {
    ...project,
    version: 2,
    name: "Revision A",
  });
  assert.equal((await patch(m, { version: 2, archived: true })).status, 200);
  assert.equal((await patch(a, { version: 2, archived: false })).status, 409);
  assert.equal((await current()).archived, true);
  assert.equal((await patch(a, { version: 3, archived: false })).status, 200);
  assert.equal((await current()).version, 4);
});
