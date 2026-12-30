import { useEffect, useRef, useState } from "react";
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import { useSend, useStateOf, write } from "../store";
import { Avatar, Modal, Resource } from "../ui";
import { policy, type Item } from "../../shared/access";
import {
  STATUS_LABELS,
  PRIORITY_LABELS,
  TASK_STATUSES,
  type TaskStatus,
  type Project,
} from "../../shared/domain";
import { TaskForm } from "./TaskForm";

export default function Detail() {
  const { projectId, taskId } = useParams(),
    { search } = useLocation(),
    go = useNavigate();
  const { refresh } = useOutletContext<{ refresh: () => void }>();
  const [busy, wait] = useState(false);
  const [rev, reload] = useState(0);
  const projects = useStateOf((s) => s.entries.projects?.data as Project[]);
  const archived = !!projects.find((p) => p.id === projectId)?.archived;
  function close() {
    go("/projects/" + projectId + "/tasks" + search, { replace: true });
  }
  return (
    <Modal label="Task details" busy={busy} close={close}>
      <Resource<Item>
        slot="detail"
        key={rev}
        path={"projects/" + projectId + "/tasks/" + encodeURIComponent(taskId!)}
      >
        {(task) => (
          <Edit
            busy={busy}
            wait={wait}
            key={task.id}
            task={task}
            archived={archived}
            reload={() => {
              refresh();
              reload((x) => x + 1);
            }}
            saved={(mounted) => {
              refresh();
              if (mounted) close();
            }}
          />
        )}
      </Resource>
    </Modal>
  );
}
function Edit({
  busy,
  wait,
  task,
  archived,
  saved,
  reload,
}: {
  busy: boolean;
  wait: (saving: boolean) => void;
  task: Item;
  archived: boolean;
  saved: (mounted: boolean) => void;
  reload: () => void;
}) {
  const [status, set] = useState(task.status),
    [error, warn] = useState(""),
    [conflict, clash] = useState(false);
  const [editing, edit] = useState(false),
    [confirm, setConfirm] = useState(false);
  const send = useSend(),
    user = useStateOf((s) => s.user)!;
  const canManage = policy[user.role].manage && !archived;
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function mutate(method: "PATCH" | "DELETE") {
    wait(true);
    warn("");
    clash(false);
    const action = await send(
      write({
        method,
        path: "projects/" + task.projectId + "/tasks/" + task.id,
        body:
          method === "PATCH"
            ? { version: task.version, status }
            : { version: task.version },
      }),
    );
    if (write.fulfilled.match(action)) {
      saved(mounted.current);
      return;
    }
    if (!mounted.current) return;
    wait(false);
    clash(action.payload?.code === 409);
    warn(
      action.payload?.code === 409
        ? "409 · " + action.payload.error
        : action.payload?.error || "Save failed",
    );
  }
  return (
    <>
      <code>{task.id.toUpperCase()}</code>
      <h2>{task.title}</h2>
      {editing ? (
        <TaskForm
          busy={busy}
          wait={wait}
          archived={archived}
          projectId={task.projectId}
          task={task}
          defaultOwner={user.id}
          reload={reload}
          cancel={() => edit(false)}
          saved={(_, live) => saved(live)}
        />
      ) : (
        <>
          <Avatar id={task.owner} />
          {task.description && (
            <p className="task-description">{task.description}</p>
          )}
          <div className="task-meta">
            <span>
              <small>PRIORITY</small>
              <b className={"priority " + task.priority}>
                {PRIORITY_LABELS[task.priority]}
              </b>
            </span>
            <span>
              <small>DUE DATE</small>
              <b>{task.dueDate || "No deadline"}</b>
            </span>
          </div>
          <label>
            Status
            <select
              aria-label="Status"
              disabled={archived || busy}
              value={status}
              onChange={(e) => set(e.target.value as TaskStatus)}
            >
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          {archived && (
            <p className="archived-message">
              This project is archived. Task changes are disabled.
            </p>
          )}
          {error && (
            <p role="alert">
              {error} <button onClick={reload}>Reload</button>
            </p>
          )}
          {!archived && (
            <button
              className="primary"
              disabled={busy || conflict || status === task.status}
              onClick={() => void mutate("PATCH")}
            >
              {busy ? "Saving…" : "Save changes"}
            </button>
          )}
          {canManage && (
            <div className="management-actions">
              {confirm ? (
                <div className="confirm-operation">
                  <p>Delete this task permanently?</p>
                  <button
                    className="danger"
                    disabled={busy || conflict}
                    onClick={() => void mutate("DELETE")}
                  >
                    Confirm delete
                  </button>
                  <button disabled={busy} onClick={() => setConfirm(false)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <button
                    disabled={busy || conflict}
                    onClick={() => edit(true)}
                  >
                    Edit details
                  </button>
                  <button
                    className="danger"
                    disabled={busy || conflict}
                    onClick={() => setConfirm(true)}
                  >
                    Delete task
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
