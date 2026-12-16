import { useState } from 'react';
import {
  PRIORITIES,
  TASK_STATUSES,
  STATUS_LABELS,
  type Task,
  type TaskStatus,
  type Priority,
} from '../../../shared/types/domain';
import { Editor } from '../../../shared/ui/Editor';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { editTask, addTask, deleteTask } from '../model/tasksThunks';
import { selectProjects } from '../../projects/model/projectsSelectors';

export function TaskForm({
  task,
  initialProject,
  initialStatus,
  close,
}: {
  task?: Task;
  initialProject?: string;
  initialStatus?: TaskStatus;
  close: () => void;
}) {
  const dispatch = useAppDispatch();
  const projects = useAppSelector(selectProjects);
  const [projectId, setProject] = useState(
    task?.projectId ||
      (projects.some((p) => p.id === initialProject) ? initialProject! : (projects[0]?.id ?? '')),
  );
  const [status, setStatus] = useState(task?.status ?? initialStatus ?? 'todo');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [dueDate, setDate] = useState(task?.dueDate ?? '');
  const [title, setTitle] = useState(task?.title ?? '');
  const payload = { title, status, priority, projectId, dueDate };
  return (
    <Editor
      item="task"
      name={task?.title}
      close={close}
      onSave={() =>
        task
          ? dispatch(editTask({ ...payload, id: task.id })).unwrap()
          : dispatch(addTask(payload)).unwrap()
      }
      onRemove={task ? () => dispatch(deleteTask(task.id)).unwrap() : undefined}
    >
      <label>
        Task title
        <input
          value={title}
          required
          maxLength={80}
          placeholder="e.g. Select a cover photo"
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Project
        <select value={projectId} required onChange={(e) => setProject(e.target.value)}>
          {projects.map((p) => (
            <option value={p.id} key={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="pair">
        <label>
          Priority
          <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p[0].toUpperCase() + p.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Due date
        <input
          type="date"
          max="9999-12-31"
          min="0001-01-01"
          value={dueDate}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
    </Editor>
  );
}
