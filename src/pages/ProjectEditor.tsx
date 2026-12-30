import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Modal } from "../ui";
import { useSend, write, readProjects, read } from "../store";
import type { Project } from "../../shared/domain";

export function ProjectEditor({
  project,
  close,
}: {
  project?: Project;
  close: () => void;
}) {
  const go = useNavigate(),
    send = useSend();
  // Keep the version the user actually opened, even if the sidebar refreshes.
  const [base, setBase] = useState(project);
  const [conflict, setConflict] = useState(false);
  const [name, setName] = useState(project?.name || "");
  const [description, setDescription] = useState(project?.description || "");
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [confirm, setConfirm] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function reload() {
    wait(true);
    const result = await send(readProjects());
    wait(false);
    const latest = read.fulfilled.match(result)
      ? (result.payload as Project[]).find((p) => p.id === base?.id)
      : undefined;
    if (!latest) {
      warn("Could not reload this project. Try again.");
      return;
    }
    setBase(latest);
    setName(latest.name);
    setDescription(latest.description);
    setConfirm(false);
    setConflict(false);
    warn("");
  }
  async function save(archive?: boolean) {
    if (busy || conflict) return;
    wait(true);
    warn("");
    const body =
      archive === undefined
        ? { name: name.trim(), description: description.trim() }
        : { archived: archive };
    const action = await send(
      write({
        method: project ? "PATCH" : "POST",
        path: project ? "projects/" + project.id : "projects",
        body: base ? { ...body, version: base.version } : body,
      }),
    );
    if (!mounted.current) return;
    wait(false);
    if (write.fulfilled.match(action)) {
      const item = action.payload as Project;
      close();
      if (!project) go("/projects/" + item.id + "/tasks");
    } else {
      const stale = action.payload?.reason === "stale-project";
      setConflict(stale);
      warn(
        (stale ? "409 · " : "") +
          (action.payload?.error || "Project could not be saved."),
      );
    }
  }
  const title = project ? "Edit project" : "New project";
  return (
    <Modal label={title} busy={busy} close={close}>
      <h2>{title}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label>
          Project name
          <input
            disabled={busy}
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Description
          <textarea
            disabled={busy}
            maxLength={1000}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert">
            {error}{" "}
            {conflict && (
              <button type="button" disabled={busy} onClick={reload}>
                Reload
              </button>
            )}
          </p>
        )}
        <button className="primary" disabled={busy || conflict || !name.trim()}>
          {busy ? "Saving…" : project ? "Save project" : "Create project"}
        </button>
      </form>
      {base && !conflict && (
        <div className="management-actions">
          {base.archived ? (
            <button disabled={busy} onClick={() => void save(false)}>
              Restore project
            </button>
          ) : confirm ? (
            <div className="confirm-operation">
              <p>
                Archive this project? Its tasks will remain visible, with edits
                disabled until the project is restored.
              </p>
              <button disabled={busy} onClick={() => void save(true)}>
                Confirm archive
              </button>
              <button disabled={busy} onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button disabled={busy} onClick={() => setConfirm(true)}>
              Archive project
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
