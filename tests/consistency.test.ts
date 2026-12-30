import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openWorkspace } from "../server/state.ts";
import { summarizeReports } from "../shared/reports.ts";
import { workspace, read, write, session } from "../src/store.ts";
import { people } from "../shared/access.ts";

test("QA-08/09 | A late project list preserves newer edits and newly created projects", () => {
  const reduce = workspace.reducer;
  const arg = { slot: "projects" as const, path: "projects" };
  const original = {
    id: "p1",
    name: "Original",
    description: "",
    archived: false,
    version: 1,
  };
  const updated = { ...original, archived: true, version: 2 };
  const added = { ...original, id: "p4", name: "New" };
  let s = reduce(undefined, session.fulfilled(people[0], "user", undefined));
  s = reduce(s, read.pending("initial", arg));
  s = reduce(s, read.fulfilled([original], "initial", arg));
  s = reduce(s, read.pending("old", arg));
  assert.deepEqual(s.entries.projects?.data, [original]);
  s = reduce(
    s,
    write.fulfilled(updated, "edit", {
      method: "PATCH",
      path: "projects/p1",
      body: { version: 1, archived: true },
    }),
  );
  s = reduce(
    s,
    write.fulfilled(added, "create", {
      method: "POST",
      path: "projects",
      body: { name: "New" },
    }),
  );
  s = reduce(s, read.fulfilled([original], "old", arg));
  assert.deepEqual(s.entries.projects?.data, [updated, added]);
});
test("QA-11 | v0.4.0 workspace migrates without resetting tasks, roles or project data", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "projectflow-legacy-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "workspace.json");
  const state = openWorkspace().current;
  state.projects[0].archived = true;
  state.projects[0].name = "Existing project";
  state.people[1].role = "Regular User";
  state.tasks[0].description = "Keep my notes";
  const legacy = {
    ...state,
    schema: 1,
    projects: state.projects.map(({ version, ...project }) => project),
  };
  const before = JSON.stringify(legacy);
  await writeFile(path, before);
  const store = openWorkspace(path);
  assert.deepEqual(store.current, state);
  assert.equal(await readFile(path, "utf8"), before);
  store.commit(store.current);
  assert.deepEqual(openWorkspace(path).current, state);
});
test("QA-12 | Workload includes archived rows and totals by person", () => {
  const counts = { todo: 1, in_progress: 2, done: 3 };
  const row = {
    id: "p1",
    name: "First",
    counts,
    archived: false,
    overdue: 2,
    workload: [{ id: "lea", name: "Lea Park", counts, overdue: 2 }],
  };
  assert.deepEqual(
    summarizeReports([row, { ...row, id: "p2", archived: true }]),
    {
      count: 12,
      done: 6,
      overdue: 4,
      workload: [
        { id: "lea", name: "Lea Park", total: 12, done: 6, overdue: 4 },
      ],
    },
  );
  assert.deepEqual(summarizeReports([]), {
    count: 0,
    done: 0,
    overdue: 0,
    workload: [],
  });
});
