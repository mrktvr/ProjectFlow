import { useState } from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useOutletContext,
} from "react-router-dom";
import { Modal } from "../ui";
import { useStateOf } from "../store";
import type { Project } from "../../shared/domain";
import { TaskForm } from "./TaskForm";

export default function NewTask() {
  const { projectId } = useParams(),
    go = useNavigate(),
    { search } = useLocation();
  const { refresh } = useOutletContext<{ refresh: () => void }>();
  const projects = useStateOf((s) => s.entries.projects?.data as Project[]);
  const user = useStateOf((s) => s.user)!;
  const [busy, wait] = useState(false);
  const archived = !!projects.find((p) => p.id === projectId)?.archived;
  const base = "/projects/" + projectId + "/tasks";
  function close() {
    go(base + search, { replace: true });
  }
  return (
    <Modal label="New task" busy={busy} close={close}>
      <h2>Create a task</h2>
      <TaskForm
        busy={busy}
        wait={wait}
        archived={archived}
        projectId={projectId!}
        defaultOwner={user.id}
        saved={(task, mounted) => {
          refresh();
          if (mounted)
            go(base + "?q=" + encodeURIComponent(task.id), { replace: true });
        }}
      />
    </Modal>
  );
}
