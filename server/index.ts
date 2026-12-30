import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  policy,
  canRead,
  pageSize,
  roles,
  type Item,
  type Counts,
  type Overview,
} from "../shared/access.ts";
import { PRIORITIES, TASK_STATUSES, type Project } from "../shared/domain.ts";
import { openWorkspace, validDate } from "./state.ts";

const demoPasswords: Record<string, string> = {
  aya: "summit1",
  max: "summit2",
  lea: "summit3",
};
const count = (rows: Item[]) =>
  rows.reduce<Counts>(
    (a, t) => {
      a[t.status]++;
      return a;
    },
    { todo: 0, in_progress: 0, done: 0 },
  );
const mime: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".html": "text/html",
};
class Invalid extends Error {}
async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let text = "";
  try {
    for await (const part of req) {
      text += part;
      if (text.length > 16_384) throw Error("too large");
    }
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error("not object");
    return value;
  } catch {
    throw new Invalid("Malformed request");
  }
}
function known(input: Record<string, unknown>, fields: string[]) {
  if (Object.keys(input).some((k) => !fields.includes(k)))
    throw new Invalid("Unsupported field");
}
function name(value: unknown, required = true): string {
  if (
    typeof value !== "string" ||
    value.length > 120 ||
    (required && !value.trim())
  )
    throw new Invalid("Name or title must contain 1–120 characters");
  return value.trim();
}
function description(value: unknown): string {
  if (typeof value !== "string" || value.length > 1000)
    throw new Invalid("Description can contain up to 1000 characters");
  return value.trim();
}
function projectFields(input: Record<string, unknown>, previous?: Project) {
  known(
    input,
    previous
      ? ["name", "description", "archived", "version"]
      : ["name", "description"],
  );
  if ("archived" in input && typeof input.archived !== "boolean")
    throw new Invalid("Invalid archive flag");
  return {
    name: name("name" in input ? input.name : previous?.name),
    description: description(
      "description" in input
        ? input.description
        : (previous?.description ?? ""),
    ),
    archived: ("archived" in input
      ? input.archived
      : (previous?.archived ?? false)) as boolean,
  };
}

export function makeApp(wait = 180, file = ":memory:") {
  const workspace = openWorkspace(file);
  const sessions = new Map<string, string>();
  const findUser = (token: string) =>
    workspace.current.people.find((p) => p.id === sessions.get(token));
  const host = "127.0.0.1";
  function taskFields(input: Record<string, unknown>, previous?: Item) {
    const owner = "owner" in input ? input.owner : previous?.owner;
    const status =
      "status" in input ? input.status : (previous?.status ?? "todo");
    const priority =
      "priority" in input ? input.priority : (previous?.priority ?? "medium");
    const dueDate =
      "dueDate" in input ? input.dueDate : (previous?.dueDate ?? "");
    if (
      typeof owner !== "string" ||
      !workspace.current.people.some((p) => p.id === owner)
    )
      throw new Invalid("Choose a valid assignee");
    if (!TASK_STATUSES.some((s) => s === status))
      throw new Invalid("Invalid status");
    if (!PRIORITIES.some((p) => p === priority))
      throw new Invalid("Invalid priority");
    if (!validDate(dueDate)) throw new Invalid("Invalid due date");
    return {
      title: name("title" in input ? input.title : previous?.title),
      description: description(
        "description" in input
          ? input.description
          : (previous?.description ?? ""),
      ),
      owner,
      status: status as Item["status"],
      priority: priority as Item["priority"],
      dueDate,
    };
  }

  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const send = (code: number, data: unknown) => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    const fail = (code: number, error: string) => send(code, { error });
    try {
      const origin = "http://" + host + ":" + req.socket.localPort;
      if (req.headers.host !== host + ":" + req.socket.localPort)
        return fail(403, "Loopback host required");
      let target: URL;
      try {
        const raw = req.url || "/";
        if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\"))
          throw new Invalid("Invalid URL");
        decodeURI(raw);
        target = new URL(raw, origin);
        if (target.origin !== origin) throw new Invalid("Invalid URL");
      } catch {
        return fail(400, "Invalid URL");
      }
      const { pathname: path, searchParams: q } = target;
      const method = req.method;
      if (!path.startsWith("/api/")) {
        if (method !== "GET") return fail(405, "GET required");
        const asset = /^\/assets\/[\w.-]+$/.test(path);
        const filename = asset ? path.slice(1) : "index.html";
        const content = await readFile(resolve("dist", filename)).catch(
          () => null,
        );
        if (!content) return fail(404, "Build the client first");
        res.writeHead(200, {
          "Content-Type": mime[extname(filename)] || "application/octet-stream",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": asset
            ? "public,max-age=31536000,immutable"
            : "no-cache",
        });
        return res.end(content);
      }
      if (
        method !== "GET" &&
        (req.headers.origin !== origin ||
          req.headers["content-type"] !== "application/json")
      )
        return fail(403, "Local JSON requests only");
      const token =
        req.headers.cookie?.match(/(?:^|; *)pf=([\w-]+)/)?.[1] || "";
      if (path === "/api/accounts" && method === "GET")
        return send(200, workspace.current.people);
      if (path === "/api/session" && method === "POST") {
        const { id, password } = await body(req);
        const user = workspace.current.people.find((p) => p.id === id);
        if (!user || demoPasswords[user.id] !== password)
          return fail(401, "Incorrect demo credentials");
        sessions.delete(token);
        const sid = randomUUID();
        sessions.set(sid, user.id);
        res.setHeader(
          "Set-Cookie",
          "pf=" + sid + "; HttpOnly; SameSite=Strict; Path=/",
        );
        return send(200, user);
      }
      if (path === "/api/session" && method === "DELETE") {
        sessions.delete(token);
        res.setHeader(
          "Set-Cookie",
          "pf=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/",
        );
        return send(200, null);
      }
      if (path === "/api/session" && method === "GET")
        return send(200, findUser(token) || null);
      if (!findUser(token)) return fail(401, "Sign in required");

      await delay(wait);
      if (!findUser(token)) return fail(401, "Session ended");
      // Read the body before resolving authorization and current data again.
      // From that point on, validation + commit is synchronous in one server.
      const input = ["POST", "PATCH", "DELETE"].includes(method || "")
        ? await body(req)
        : {};
      const user = findUser(token);
      if (!user) return fail(401, "Session ended");
      const rights = policy[user.role];
      const state = workspace.current;

      if (path === "/api/people" && method === "GET")
        return send(200, state.people);
      if (path === "/api/access" && method === "GET")
        return rights.access
          ? send(200, state.people)
          : fail(403, "Administrator required");
      const account = path.match(/^\/api\/access\/([\w-]+)$/);
      if (account && method === "PATCH") {
        if (!rights.access) return fail(403, "Administrator required");
        const person = state.people.find((p) => p.id === account[1]);
        if (!person) return fail(404, "Account not found");
        known(input, ["role"]);
        const role = roles.find((r) => r === input.role);
        if (!role) return fail(400, "Invalid role");
        if (person.id === user.id && role !== user.role)
          return fail(403, "Your own role cannot be changed");
        const updated = { ...person, role };
        const nextPeople = state.people.map((p) =>
          p.id === person.id ? updated : p,
        );
        if (!nextPeople.some((p) => p.role === "Administrator"))
          return fail(409, "Keep an administrator");
        workspace.commit({ ...state, people: nextPeople });
        return send(200, updated);
      }

      if (path === "/api/reports" && method === "GET") {
        if (!rights.reports)
          return fail(403, "Manager or administrator required");
        const today = new Date().toISOString().slice(0, 10);
        const overdue = (rows: Item[]) =>
          rows.filter(
            (t) => t.status !== "done" && t.dueDate && t.dueDate < today,
          ).length;
        const reports: Overview[] = state.projects.map((p) => {
          const rows = state.tasks.filter((t) => t.projectId === p.id);
          return {
            id: p.id,
            name: p.name,
            archived: p.archived,
            counts: count(rows),
            overdue: overdue(rows),
            workload: state.people.map((person) => {
              const own = rows.filter((t) => t.owner === person.id);
              return {
                id: person.id,
                name: person.name,
                counts: count(own),
                overdue: overdue(own),
              };
            }),
          };
        });
        return send(200, reports);
      }
      if (path === "/api/projects") {
        if (method === "GET") return send(200, state.projects);
        if (method !== "POST") return fail(405, "Unsupported operation");
        if (!rights.manage)
          return fail(403, "Manager or administrator required");
        const fields = projectFields(input);
        if (
          state.projects.some(
            (p) => p.name.toLowerCase() === fields.name.toLowerCase(),
          )
        )
          return fail(409, "Project name already exists");
        if (state.nextProjectId >= Number.MAX_SAFE_INTEGER)
          return fail(409, "Project ID limit reached");
        const created = {
          id: "p" + state.nextProjectId,
          version: 1,
          ...fields,
        };
        workspace.commit({
          ...state,
          projects: [...state.projects, created],
          nextProjectId: state.nextProjectId + 1,
        });
        return send(201, created);
      }
      const projectPath = path.match(/^\/api\/projects\/(p\d+)$/);
      if (projectPath && method === "PATCH") {
        if (!rights.manage)
          return fail(403, "Manager or administrator required");
        const existing = state.projects.find((p) => p.id === projectPath[1]);
        if (!existing) return fail(404, "Project not found");
        if (!Number.isSafeInteger(input.version))
          return fail(400, "Project version required");
        if (input.version !== existing.version)
          return send(409, {
            error: "Project changed. Reload before saving.",
            reason: "stale-project",
          });
        if (existing.version >= Number.MAX_SAFE_INTEGER)
          return fail(409, "Project version limit reached");
        const fields = projectFields(input, existing);
        if (
          state.projects.some(
            (p) =>
              p.id !== existing.id &&
              p.name.toLowerCase() === fields.name.toLowerCase(),
          )
        )
          return fail(409, "Project name already exists");
        const updated = {
          ...existing,
          ...fields,
          version: existing.version + 1,
        };
        workspace.commit({
          ...state,
          projects: state.projects.map((p) =>
            p.id === updated.id ? updated : p,
          ),
        });
        return send(200, updated);
      }

      const parts = path.match(/^\/api\/projects\/(p\d+)\/tasks(?:\/(t\d+))?$/);
      const project = parts && state.projects.find((p) => p.id === parts[1]);
      if (!parts || !project) return fail(404, "Project not found");
      const [, pid, tid] = parts;
      if (tid) {
        const task = state.tasks.find(
          (t) => t.id === tid && t.projectId === pid,
        );
        if (!task || !canRead(user, task)) return fail(404, "Task unavailable");
        if (method === "GET") return send(200, task);
        if (method !== "PATCH" && method !== "DELETE")
          return fail(405, "Unsupported operation");
        if (method === "DELETE" && !rights.manage)
          return fail(403, "Manager or administrator required");
        if (
          method === "PATCH" &&
          !rights.manage &&
          Object.keys(input).some((k) => !["status", "version"].includes(k))
        )
          return fail(403, "Only your task status can be changed");
        if (project.archived) return fail(409, "Archived project is read only");
        if (!Number.isSafeInteger(input.version))
          return fail(400, "Task version required");
        if (input.version !== task.version)
          return fail(409, "Task changed. Reload before saving.");
        if (method === "DELETE") {
          known(input, ["version"]);
          workspace.commit({
            ...state,
            tasks: state.tasks.filter((t) => t.id !== task.id),
          });
          return send(200, null);
        }
        known(input, [
          "version",
          "title",
          "description",
          "status",
          "owner",
          "priority",
          "dueDate",
        ]);
        if (!rights.manage && !("status" in input))
          return fail(400, "Status required");
        if (task.version >= Number.MAX_SAFE_INTEGER)
          return fail(409, "Task version limit reached");
        const updated = {
          ...task,
          ...taskFields(input, task),
          version: task.version + 1,
        };
        workspace.commit({
          ...state,
          tasks: state.tasks.map((t) => (t.id === updated.id ? updated : t)),
        });
        return send(200, updated);
      }
      if (method === "POST") {
        if (!rights.manage)
          return fail(403, "Manager or administrator required");
        if (project.archived) return fail(409, "Archived project is read only");
        known(input, [
          "title",
          "description",
          "status",
          "owner",
          "priority",
          "dueDate",
        ]);
        if (state.nextTaskId >= Number.MAX_SAFE_INTEGER)
          return fail(409, "Task ID limit reached");
        const created: Item = {
          id: "t" + state.nextTaskId,
          projectId: pid,
          ...taskFields(input),
          version: 1,
        };
        workspace.commit({
          ...state,
          tasks: [created, ...state.tasks],
          nextTaskId: state.nextTaskId + 1,
        });
        return send(201, created);
      }
      if (method !== "GET") return fail(405, "GET required");
      const status = q.get("status") || "",
        term = (q.get("q") || "").trim().toLowerCase();
      const owner = q.get("owner") || "",
        priority = q.get("priority") || "";
      if (
        term.length > 80 ||
        (status && !TASK_STATUSES.some((s) => s === status)) ||
        (owner && !state.people.some((p) => p.id === owner)) ||
        (priority && !PRIORITIES.some((p) => p === priority))
      )
        return fail(400, "Invalid filter");
      if (q.get("demoError") === "1")
        return fail(503, "Demo service is temporarily unavailable.");
      // Scope rows before computing counts or pagination.
      const pool = state.tasks.filter(
        (t) =>
          t.projectId === pid &&
          canRead(user, t) &&
          (!term || t.title.toLowerCase().includes(term) || t.id === term) &&
          (!owner || t.owner === owner) &&
          (!priority || t.priority === priority),
      );
      const rows = status ? pool.filter((t) => t.status === status) : pool;
      const page = Math.min(
        Math.max(1, Math.ceil(rows.length / pageSize)),
        Math.max(1, Math.floor(Number(q.get("page")) || 1)),
      );
      return send(200, {
        items: rows.slice((page - 1) * pageSize, page * pageSize),
        page,
        total: rows.length,
        counts: count(pool),
      });
    } catch (e) {
      if (e instanceof Invalid) return fail(400, e.message);
      console.error("ProjectFlow request failed:", e);
      return fail(
        500,
        "Unable to complete request. Local workspace was not updated.",
      );
    }
  });
}
