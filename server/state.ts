import { randomUUID } from "node:crypto";
import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { people, roles, type Item, type Person } from "../shared/access.ts";
import { PRIORITIES, TASK_STATUSES, type Project } from "../shared/domain.ts";
import { SEED_PROJECTS, SEED_TASKS } from "./seed.ts";

export type Workspace = {
  schema: 2;
  nextProjectId: number;
  nextTaskId: number;
  projects: Project[];
  tasks: Item[];
  people: Person[];
};

function seed(): Workspace {
  return {
    schema: 2,
    nextProjectId: 4,
    nextTaskId: SEED_TASKS.length + 1,
    projects: SEED_PROJECTS.map((p) => ({ ...p })),
    people: people.map((p) => ({ ...p })),
    tasks: SEED_TASKS.map((t, i): Item => {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() + (i % 31) - 10);
      return {
        ...t,
        owner: people[(i + Math.floor(i / 3)) % 3].id,
        version: 1,
        description: `Synthetic task for ${SEED_PROJECTS.find((p) => p.id === t.projectId)?.name}: ${t.title}.`,
        priority:
          PRIORITIES[(i < 9 ? i : Math.floor(i / 9)) % PRIORITIES.length],
        dueDate: i % 5 ? date.toISOString().slice(0, 10) : "",
      };
    }),
  };
}

export function validDate(value: unknown): value is string {
  if (value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value + "T00:00:00.000Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function validate(state: Workspace) {
  if (
    state?.schema !== 2 ||
    !Array.isArray(state.people) ||
    !Array.isArray(state.tasks) ||
    !Array.isArray(state.projects) ||
    !Number.isSafeInteger(state.nextProjectId) ||
    !Number.isSafeInteger(state.nextTaskId) ||
    state.nextProjectId < 1 ||
    state.nextTaskId < 1
  )
    throw Error("Invalid workspace file");
  const personIds = new Set(state.people.map((p) => p.id));
  const projectIds = new Set(state.projects.map((p) => p.id));
  const taskIds = new Set(state.tasks.map((t) => t.id));
  if (
    state.people.length !== people.length ||
    people.some((p) => !personIds.has(p.id)) ||
    personIds.size !== state.people.length ||
    projectIds.size !== state.projects.length ||
    taskIds.size !== state.tasks.length ||
    !state.people.some((p) => p.role === "Administrator") ||
    state.people.some(
      (p) => typeof p.name !== "string" || !roles.includes(p.role),
    ) ||
    state.projects.some(
      (p) =>
        !/^p[1-9]\d*$/.test(p.id) ||
        Number(p.id.slice(1)) >= state.nextProjectId ||
        typeof p.name !== "string" ||
        typeof p.description !== "string" ||
        typeof p.archived !== "boolean" ||
        !Number.isSafeInteger(p.version) ||
        p.version < 1,
    ) ||
    state.tasks.some(
      (t) =>
        !/^t[1-9]\d*$/.test(t.id) ||
        Number(t.id.slice(1)) >= state.nextTaskId ||
        !projectIds.has(t.projectId) ||
        !personIds.has(t.owner) ||
        typeof t.title !== "string" ||
        typeof t.description !== "string" ||
        !PRIORITIES.includes(t.priority) ||
        !TASK_STATUSES.includes(t.status) ||
        !validDate(t.dueDate) ||
        !Number.isSafeInteger(t.version) ||
        t.version < 1,
    )
  )
    throw Error("Invalid workspace data");
}

// A single local server owns this file. Write to a new sibling, flush it,
// then atomically rename it over the previous file before publishing new state.
export function openWorkspace(file = ":memory:") {
  const path = file === ":memory:" ? null : resolve(file);
  function persist(state: Workspace) {
    if (!path) return;
    mkdirSync(dirname(path), { recursive: true });
    const temp = path + "." + randomUUID() + ".tmp";
    try {
      const fd = openSync(temp, "wx", 0o600);
      try {
        writeFileSync(fd, JSON.stringify(state), "utf8");
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
      renameSync(temp, path);
    } finally {
      rmSync(temp, { force: true });
    }
  }
  let current: Workspace;
  if (path) {
    try {
      const saved = JSON.parse(readFileSync(path, "utf8"));
      // A v0.4.0 file is upgraded in memory. Its next successful write saves schema 2.
      if (saved.schema === 1) {
        saved.projects = saved.projects.map((p: Project) => ({
          ...p,
          version: 1,
        }));
        saved.schema = 2;
      }
      current = saved;
      validate(current);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT")
        throw Error(
          "Cannot load workspace. Keep the file and restore a valid backup.",
          { cause: e },
        );
      current = seed();
      persist(current);
    }
  } else current = seed();
  return {
    get current() {
      return current;
    },
    commit(next: Workspace) {
      persist(next);
      current = next;
    },
  };
}
