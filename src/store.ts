import {
  createAsyncThunk,
  createSlice,
  configureStore,
} from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import type { Item, Overview, Page, Person } from "../shared/access.ts";
import type { Project } from "../shared/domain.ts";

type Failure = { code: number; error: string; reason?: string };
type Config = { rejectValue: Failure };
type Result = Item | Overview[] | Page | Person[] | Project[];
type Slot = "list" | "detail" | "reports" | "access" | "projects" | "accounts";
type Request = { slot: Slot; path: string };
type Entry = {
  id: string;
  path: string;
  status: "loading" | "success" | "error";
  data?: Result;
  error?: Failure;
};
type State = {
  user?: Person;
  sessionKey?: string;
  boot: boolean;
  busy: boolean;
  loginError?: string;
  logoutFailed?: boolean;
  entries: Partial<Record<Slot, Entry>>;
};
const empty = (): State => ({ boot: false, busy: false, entries: {} });
async function api<T>(
  path: string,
  signal: AbortSignal,
  method = "GET",
  payload?: unknown,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok)
    throw { code: response.status, error: data.error, reason: data.reason };
  return data;
}
const failure = (e: unknown): Failure =>
  typeof e === "object" && e !== null && "code" in e && "error" in e
    ? (e as Failure)
    : { code: 0, error: "Cannot reach the local API. Check the server." };
export const session = createAsyncThunk<
  Person | null,
  undefined | "logout" | { id: string; password: string },
  Config
>("workspace/session", async (input, ctx) => {
  try {
    return await api(
      "session",
      ctx.signal,
      !input ? "GET" : input === "logout" ? "DELETE" : "POST",
      input && input !== "logout" ? input : undefined,
    );
  } catch (e) {
    return ctx.rejectWithValue(failure(e));
  }
});
export const read = createAsyncThunk<Result, Request, Config>(
  "workspace/read",
  async ({ path }, ctx) => {
    try {
      return await api<Result>(path, ctx.signal);
    } catch (e) {
      return ctx.rejectWithValue(failure(e));
    }
  },
);
export const readProjects = () => read({ slot: "projects", path: "projects" });

// Projects can be archived, never removed. A late list must not undo a newer local save.
function mergeProjects(current: Project[], incoming: Project[]) {
  const byId = new Map(current.map((p) => [p.id, p]));
  for (const p of incoming) {
    if (p.version >= (byId.get(p.id)?.version ?? 0)) byId.set(p.id, p);
  }
  return Array.from(byId.values());
}
export type WriteRequest = {
  method: "POST" | "PATCH" | "DELETE";
  path: string;
  body: unknown;
};
export const write = createAsyncThunk<
  Item | Project | Person | null,
  WriteRequest,
  Config
>("workspace/write", async ({ method, path, body }, ctx) => {
  try {
    return await api<Item | Project | Person | null>(
      path,
      ctx.signal,
      method,
      body,
    );
  } catch (e) {
    const problem = failure(e);
    if (problem.code === 409 && path.includes("/tasks"))
      void ctx.dispatch(readProjects());
    return ctx.rejectWithValue(problem);
  }
});
// Refresh the current account on tab focus without resetting successful reads.
// A session key prevents a delayed identity response replacing a newer sign-in.
export const refreshIdentity = createAsyncThunk<Person | null, string, Config>(
  "workspace/refreshIdentity",
  async (_, ctx) => {
    try {
      return await api<Person | null>("session", ctx.signal);
    } catch (e) {
      return ctx.rejectWithValue(failure(e));
    }
  },
);
export const workspace = createSlice({
  name: "workspace",
  initialState: { ...empty(), boot: true } as State,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(session.pending, (s) => {
      s.busy = true;
      s.loginError = undefined;
      s.logoutFailed = false;
    })
      .addCase(session.fulfilled, (_, a) => ({
        ...empty(),
        user: a.payload ?? undefined,
        sessionKey: a.meta.requestId,
      }))
      .addCase(session.rejected, (s, a) => {
        if (a.meta.arg === "logout" && s.user && a.payload?.code !== 401) {
          s.busy = false;
          s.logoutFailed = true;
          return;
        }
        return {
          ...empty(),
          loginError:
            a.payload?.code === 401 && (a.meta.arg === "logout" || !a.meta.arg)
              ? undefined
              : a.payload?.error,
        };
      })
      .addCase(read.pending, (s, a) => {
        const { slot, path } = a.meta.arg;
        const data = slot === "projects" ? s.entries.projects?.data : undefined;
        s.entries[slot] = {
          id: a.meta.requestId,
          path,
          status: "loading",
          data,
        };
      })
      .addCase(read.fulfilled, (s, a) => {
        const e = s.entries[a.meta.arg.slot];
        if (e?.id !== a.meta.requestId) return;
        e.data =
          a.meta.arg.slot === "projects"
            ? mergeProjects((e.data ?? []) as Project[], a.payload as Project[])
            : a.payload;
        e.status = "success";
      })
      .addCase(read.rejected, (s, a) => {
        const e = s.entries[a.meta.arg.slot];
        if (e?.id !== a.meta.requestId || a.meta.aborted) return;
        if (a.payload?.code === 401) return empty();
        e.status = "error";
        e.error = a.payload;
      })
      .addCase(write.fulfilled, (s, a) => {
        if (!s.user || !/^projects(?:\/[^/]+)?$/.test(a.meta.arg.path)) return;
        const entry = s.entries.projects;
        const project = a.payload as Project;
        if (entry?.data && project) {
          entry.data = mergeProjects(entry.data as Project[], [project]);
        }
      })
      .addCase(write.rejected, (_, a) => {
        if (a.payload?.code === 401) return empty();
      })
      .addCase(refreshIdentity.fulfilled, (s, a) => {
        if (s.busy || s.sessionKey !== a.meta.arg) return;
        if (!a.payload) return empty();
        if (s.user?.id !== a.payload.id || s.user?.role !== a.payload.role)
          return { ...empty(), user: a.payload, sessionKey: a.meta.requestId };
      });
  },
});
export const store = configureStore({ reducer: workspace.reducer });
export const useSend = useDispatch.withTypes<typeof store.dispatch>();
export const useStateOf = useSelector.withTypes<State>();
export type { Slot };
