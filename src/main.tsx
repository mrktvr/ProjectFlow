import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  Outlet,
  Navigate,
  useParams,
  useLocation,
  useOutletContext,
} from "react-router-dom";
import {
  ChartNoAxesColumn,
  Users,
  LogOut,
  Layers3,
  ArrowRight,
  PanelLeft,
  SquareKanban,
  Smartphone,
  BookOpen,
  Plus,
} from "lucide-react";
import {
  store,
  useStateOf,
  useSend,
  session,
  read,
  refreshIdentity,
  readProjects,
} from "./store";
import type { Project } from "../shared/domain";
import type { Person } from "../shared/access";
import { ProjectEditor } from "./pages/ProjectEditor";
import { Logo, Loading, Denied, Notice } from "./ui";
import { policy, people } from "../shared/access";
import "@fontsource-variable/dm-sans";
import "./style.css";
const Tasks = lazy(() => import("./pages/Tasks")),
  Detail = lazy(() => import("./pages/Detail")),
  Reports = lazy(() => import("./pages/Reports")),
  Access = lazy(() => import("./pages/Access")),
  NewTask = lazy(() => import("./pages/NewTask"));
function Login() {
  const [index, choose] = useState(2);
  const [password, set] = useState("");
  const send = useSend();
  const busy = useStateOf((s) => s.busy),
    loginError = useStateOf((s) => s.loginError);
  const profiles = useStateOf((s) => s.entries.accounts);
  const accounts =
    profiles?.status === "success" ? (profiles.data as Person[]) : people;
  useEffect(() => {
    const req = send(read({ slot: "accounts", path: "accounts" }));
    return () => req.abort();
  }, [send, loginError]);
  return (
    <div className="auth">
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          send(session({ id: accounts[index].id, password }));
        }}
      >
        <Logo />
        <h1>Open your workspace</h1>
        <p>Choose a local demo account.</p>
        {accounts.map((p, i) => (
          <button
            type="button"
            aria-pressed={index === i}
            key={p.id}
            onClick={() => {
              choose(i);
              set("");
            }}
          >
            <strong>{p.name}</strong>
            {profiles?.status === "success" ? p.role : ""}
          </button>
        ))}
        <label>
          Demo password
          <input
            type="password"
            autoComplete="off"
            required
            value={password}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <p>
          For this demo, enter <b>summit{index + 1}</b>
        </p>
        {loginError && <div role="alert">{loginError}</div>}
        <button className="primary" disabled={busy}>
          Sign in <ArrowRight size={17} />
        </button>
      </form>
    </div>
  );
}
function Shell() {
  const user = useStateOf((s) => s.user)!;
  const send = useSend();
  const [open, toggle] = useState(false);
  const [creating, setCreating] = useState(false);
  const projects =
    useStateOf((s) => s.entries.projects?.data as Project[]) || [];
  const location = useLocation();
  useEffect(() => toggle(false), [location.pathname]);
  const rights = policy[user.role];
  const busy = useStateOf((s) => s.busy),
    logoutFailed = useStateOf((s) => s.logoutFailed);
  const syncError = useStateOf((s) => s.entries.projects?.status === "error");
  const signOut = () => send(session("logout"));
  return (
    <div className={"shell" + (open ? " open" : "")}>
      <aside>
        <Logo />
        <small>PROJECTS</small>
        {projects.map(({ id, name, archived }, i) => {
          const Icon = [SquareKanban, Smartphone, BookOpen][i] || SquareKanban;
          return (
            <NavLink key={id} to={"/projects/" + id + "/tasks"}>
              <Icon size={18} />
              <span className="project-name">
                {name}
                {archived && <small className="archived-tag">Archived</small>}
              </span>
            </NavLink>
          );
        })}
        {rights.manage && (
          <button className="sidebar-action" onClick={() => setCreating(true)}>
            <Plus size={17} />
            New project
          </button>
        )}
        {(rights.reports || rights.access) && <small>WORKSPACE</small>}
        {rights.reports && (
          <NavLink to="/reports">
            <ChartNoAxesColumn size={18} />
            Reports
          </NavLink>
        )}
        {rights.access && (
          <NavLink to="/access">
            <Users size={18} />
            Access
          </NavLink>
        )}
        <div className="identity">
          <i className={user.id}>{user.name.split(" ").map((x) => x[0])}</i>
          <div>
            <b>{user.name}</b>
            <span>{user.role}</span>
          </div>
          <button
            title="Sign out"
            aria-label="Sign out"
            disabled={busy}
            onClick={signOut}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      {creating && rights.manage && (
        <ProjectEditor close={() => setCreating(false)} />
      )}
      <main>
        <header>
          <button
            className="menu"
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => toggle(!open)}
          >
            <PanelLeft size={19} />
          </button>
          <Layers3 size={17} />
          Workspace <span>/</span>{" "}
          {projects.find(({ id }) =>
            location.pathname.startsWith("/projects/" + id + "/"),
          )
            ? "Projects"
            : location.pathname === "/reports"
              ? "Reports"
              : location.pathname === "/access"
                ? "Access"
                : "Page"}
          <em>Local demo</em>
        </header>
        <div className="stage">
          {syncError && (
            <Notice title="Project list may be out of date">
              <button onClick={() => send(readProjects())}>
                Refresh projects
              </button>
            </Notice>
          )}
          {logoutFailed && (
            <div className="panel notice" role="alert">
              <strong>
                Sign-out not confirmed. Your session may still be active.
              </strong>
              <button disabled={busy} onClick={signOut}>
                Retry sign out
              </button>
            </div>
          )}
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
function Guard({
  permission,
}: {
  permission: "reports" | "access" | "manage";
}) {
  const role = useStateOf((s) => s.user!.role);
  const context = useOutletContext();
  return policy[role][permission] ? <Outlet context={context} /> : <Denied />;
}
function Project() {
  const { projectId } = useParams();
  const projects =
    useStateOf((s) => s.entries.projects?.data as Project[]) || [];
  return projects.some(({ id }) => id === projectId) ? (
    <Outlet />
  ) : (
    <CheckProject key={projectId} />
  );
}
// Reports may already know a project created by another session.
function CheckProject() {
  const send = useSend();
  const entry = useStateOf((s) => s.entries.projects);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    void send(readProjects());
    setStarted(true);
  }, [send]);
  if (!started || entry?.status === "loading") return <Loading />;
  if (entry?.status === "error")
    return (
      <Notice title="Could not check project">
        <button onClick={() => send(readProjects())}>Retry</button>
      </Notice>
    );
  return <Missing />;
}
function Missing() {
  return (
    <Notice title="Page not found">
      <Link to="/">Return to tasks</Link>
    </Notice>
  );
}
function App() {
  const boot = useStateOf((s) => s.boot),
    user = useStateOf((s) => s.user);
  if (boot) return <Loading />;
  if (!user) return <Login />;
  return <Workspace key={user.id + ":" + user.role} />;
}
function Workspace() {
  const send = useSend();
  const entry = useStateOf((s) => s.entries.projects);
  const sessionKey = useStateOf((s) => s.sessionKey);
  useEffect(() => {
    const req = send(readProjects());
    return () => req.abort();
  }, [send]);
  useEffect(() => {
    const check = () => {
      if (sessionKey && document.visibilityState === "visible") {
        void send(refreshIdentity(sessionKey));
        void send(readProjects());
      }
    };
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [send, sessionKey]);
  if (!entry || (!entry.data && entry.status === "loading")) return <Loading />;
  if (!entry.data && entry.status === "error")
    return (
      <Notice title={entry.error?.error || "Projects could not be loaded"}>
        <button onClick={() => send(readProjects())}>Retry</button>
      </Notice>
    );
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Navigate replace to="/projects/p1/tasks" />} />
        <Route path="projects/:projectId" element={<Project />}>
          <Route index element={<Navigate replace to="tasks" />} />
          <Route path="tasks" element={<Tasks />}>
            <Route element={<Guard permission="manage" />}>
              <Route path="new" element={<NewTask />} />
            </Route>
            <Route path=":taskId" element={<Detail />} />
          </Route>
        </Route>
        <Route element={<Guard permission="reports" />}>
          <Route path="reports" element={<Reports />} />
        </Route>
        <Route element={<Guard permission="access" />}>
          <Route path="access" element={<Access />} />
        </Route>
        <Route path="*" element={<Missing />} />
      </Route>
    </Routes>
  );
}
store.dispatch(session(undefined));
createRoot(document.getElementById("root")!).render(
  <Provider store={store}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Provider>,
);
