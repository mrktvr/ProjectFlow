import { useEffect, useState } from "react";
import {
  Link,
  Outlet,
  useParams,
  useSearchParams,
  useNavigate,
} from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  WifiOff,
  X,
  Plus,
  Pencil,
} from "lucide-react";
import { type Page, pageSize, people, policy } from "../../shared/access";
import {
  STATUS_LABELS,
  TASK_STATUSES,
  type Project,
} from "../../shared/domain";
import { ProjectEditor } from "./ProjectEditor";
import { PRIORITIES, PRIORITY_LABELS } from "../../shared/domain";
import { Avatar, Badge, Resource } from "../ui";
import { useStateOf } from "../store";
const number = (n: number) => n.toLocaleString("en-US");
export default function Tasks() {
  const { projectId } = useParams();
  return <TaskBoard key={projectId} id={projectId!} />;
}
function TaskBoard({ id }: { id: string }) {
  const [params, setParams] = useSearchParams();
  const term = params.get("q") || "",
    status = params.get("status") || "",
    owner = params.get("owner") || "",
    priority = params.get("priority") || "";
  const [draft, setDraft] = useState(term),
    [fail, setFail] = useState(false),
    [revision, bump] = useState(0);
  const user = useStateOf((s) => s.user)!;
  const projects = useStateOf((s) => s.entries.projects?.data as Project[]);
  const project = projects.find((p) => p.id === id)!;
  const own = !policy[user.role].all;
  const canManage = policy[user.role].manage;
  const [editing, edit] = useState(false);
  const base = "/projects/" + id + "/tasks";
  const go = useNavigate();
  useEffect(() => setDraft(term), [term]);
  useEffect(() => {
    if (draft === term) return;
    const timer = setTimeout(() => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          if (draft) p.set("q", draft);
          else p.delete("q");
          p.delete("page");
          return p;
        },
        { replace: true },
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [term, draft, setParams]);
  function clearFilters() {
    setDraft("");
    setParams({}, { replace: true });
    setFail(false);
  }
  function filter(k: string, v: string) {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== "page") next.delete("page");
    setParams(next);
  }
  const query = new URLSearchParams();
  for (const k of ["q", "status", "owner", "priority", "page"])
    if (params.get(k)) query.set(k, params.get(k)!);
  if (fail) query.set("demoError", "1");
  return (
    <>
      <div className="hero board-hero">
        <div>
          <small>{own ? "MY TASKS" : "TEAM TASKS"}</small>
          <h1>{project.name}</h1>
          {project.description && <p>{project.description}</p>}
          {project.archived && (
            <p className="archived-message">Archived project · read only</p>
          )}
        </div>
        {canManage && (
          <div className="board-actions">
            <button onClick={() => edit(true)}>
              <Pencil size={15} />
              Edit project
            </button>
            {!project.archived && (
              <button
                className="primary"
                onClick={() => go(base + "/new?" + params)}
              >
                <Plus size={18} />
                New task
              </button>
            )}
          </div>
        )}
      </div>
      {editing && canManage && (
        <ProjectEditor project={project} close={() => edit(false)} />
      )}
      <div className="bar">
        <label className="search">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search tasks"
            placeholder="Search by title or task ID"
            maxLength={80}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <div className="filters" role="group" aria-label="Filter status">
          {(["", ...TASK_STATUSES] as const).map((value) => (
            <button
              key={value}
              aria-pressed={status === value}
              onClick={() => filter("status", value)}
            >
              {value ? STATUS_LABELS[value] : "All"}
            </button>
          ))}
        </div>
        {(term || status || owner || priority || !!params.get("page")) && (
          <button
            aria-label="Clear filters"
            title="Clear filters"
            onClick={clearFilters}
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div className="filter-options">
        {canManage && (
          <label>
            Assignee
            <select
              aria-label="Filter assignee"
              value={owner}
              onChange={(e) => filter("owner", e.target.value)}
            >
              <option value="">All assignees</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Priority
          <select
            aria-label="Filter priority"
            value={priority}
            onChange={(e) => filter("priority", e.target.value)}
          >
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section className="panel grid">
        <Resource<Page>
          slot="list"
          resetFilters={clearFilters}
          key={revision}
          path={base.slice(1) + "?" + query}
          retry={fail ? () => setFail(false) : undefined}
        >
          {(data) => {
            const last = Math.max(1, Math.ceil(data.total / pageSize));
            return (
              <>
                {data.total ? (
                  <>
                    <div className="row labels">
                      <span>Task</span>
                      <span>Assignee</span>
                      <span>Status</span>
                      <span />
                    </div>
                    {data.items.map((t) => (
                      <Link
                        className="row"
                        key={t.id}
                        to={base + "/" + t.id + "?" + params}
                      >
                        <div className="title">
                          <code>{t.id.toUpperCase()}</code>
                          <div className="task-row-title">
                            <b>{t.title}</b>
                            <span className={"priority " + t.priority}>
                              {PRIORITY_LABELS[t.priority]}
                              {t.dueDate ? " · " + t.dueDate : ""}
                            </span>
                          </div>
                        </div>
                        <Avatar id={t.owner} />
                        <Badge status={t.status} />
                        <ChevronRight size={16} />
                      </Link>
                    ))}
                  </>
                ) : (
                  <div className="centered">
                    <h2>No matching tasks</h2>
                    <p>Change your search or clear the filters.</p>
                  </div>
                )}
                <footer>
                  <span>
                    {number(data.total)}{" "}
                    {data.total === 1 ? "result" : "results"}
                  </span>
                  <button
                    aria-label="Previous page"
                    disabled={data.page <= 1}
                    onClick={() =>
                      filter(
                        "page",
                        data.page === 2 ? "" : String(data.page - 1),
                      )
                    }
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span>
                    Page {data.page} of {last}
                  </span>
                  <button
                    aria-label="Next page"
                    disabled={data.page >= last}
                    onClick={() => filter("page", String(data.page + 1))}
                  >
                    <ChevronRight size={16} />
                  </button>
                </footer>
              </>
            );
          }}
        </Resource>
      </section>
      <div className="demo">
        <button className="plain" onClick={() => setFail(true)} disabled={fail}>
          <WifiOff size={15} />
          Simulate error
        </button>
      </div>
      <Outlet context={{ refresh: () => bump((x) => x + 1) }} />
    </>
  );
}
