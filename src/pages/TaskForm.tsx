import { useState, useEffect, useRef } from "react";
import { useSend, write } from "../store";
import { people, type Item, type TaskFields } from "../../shared/access";
import {
  STATUS_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  TASK_STATUSES,
  type TaskStatus,
} from "../../shared/domain";

export function TaskForm({
  busy,
  wait,
  archived,
  projectId,
  task,
  saved,
  reload,
  cancel,
  defaultOwner,
}: {
  busy: boolean;
  wait: (saving: boolean) => void;
  archived: boolean;
  projectId: string;
  task?: Item;
  saved: (task: Item, mounted: boolean) => void;
  reload?: () => void;
  cancel?: () => void;
  defaultOwner: string;
}) {
  const [values, set] = useState<TaskFields>(
    task
      ? {
          title: task.title,
          description: task.description,
          owner: task.owner,
          priority: task.priority,
          dueDate: task.dueDate,
          status: task.status,
        }
      : {
          title: "",
          description: "",
          owner: defaultOwner,
          priority: "medium",
          dueDate: "",
          status: "todo",
        },
  );
  function change<K extends keyof TaskFields>(key: K, value: TaskFields[K]) {
    set((old) => ({ ...old, [key]: value }));
  }
  const [error, warn] = useState(""),
    [conflict, clash] = useState(false);
  const send = useSend();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function save() {
    wait(true);
    warn("");
    clash(false);
    const body = {
      ...values,
      title: values.title.trim(),
      description: values.description.trim(),
      ...(task ? { version: task.version } : {}),
    };
    const action = await send(
      write({
        method: task ? "PATCH" : "POST",
        path: "projects/" + projectId + "/tasks" + (task ? "/" + task.id : ""),
        body,
      }),
    );
    if (write.fulfilled.match(action)) {
      saved(action.payload as Item, mounted.current);
      return;
    }
    if (!mounted.current) return;
    wait(false);
    clash(!!task && action.payload?.code === 409);
    warn(
      action.payload?.code === 409
        ? "409 · " + action.payload.error
        : action.payload?.error || "Save failed",
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && !archived && !conflict) void save();
      }}
    >
      <label>
        Title
        <input
          disabled={busy || archived}
          required
          maxLength={120}
          value={values.title}
          onChange={(e) => change("title", e.target.value)}
        />
      </label>
      <label>
        Description
        <textarea
          disabled={busy || archived}
          rows={3}
          maxLength={1000}
          value={values.description}
          onChange={(e) => change("description", e.target.value)}
        />
      </label>
      <label>
        Assignee
        <select
          disabled={busy || archived}
          aria-label="Assignee"
          value={values.owner}
          onChange={(e) => change("owner", e.target.value)}
        >
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="form-grid">
        <label>
          Priority
          <select
            disabled={busy || archived}
            aria-label="Priority"
            value={values.priority}
            onChange={(e) =>
              change("priority", e.target.value as TaskFields["priority"])
            }
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input
            disabled={busy || archived}
            type="date"
            value={values.dueDate}
            onChange={(e) => change("dueDate", e.target.value)}
          />
        </label>
      </div>
      <label>
        Status
        <select
          disabled={busy || archived}
          aria-label="Status"
          value={values.status}
          onChange={(e) => change("status", e.target.value as TaskStatus)}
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
          This project is archived. Restore it before saving.
        </p>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          {conflict && reload && (
            <button type="button" disabled={busy} onClick={reload}>
              Reload
            </button>
          )}
        </p>
      )}
      <button
        className="primary"
        disabled={busy || archived || !values.title.trim() || conflict}
      >
        {busy ? "Saving…" : task ? "Save changes" : "Create task"}
      </button>
      {cancel && (
        <button
          type="button"
          disabled={busy}
          className="secondary-full"
          onClick={cancel}
        >
          Cancel
        </button>
      )}
    </form>
  );
}
