import { useState, type FormEvent } from 'react';
import type { NewTask, Project } from '../../../shared/types/domain';

interface Props {
  projects: readonly Project[];
  disabled: boolean;
  onSubmit: (input: NewTask) => Promise<boolean>;
}

export function TaskForm({ projects, disabled, onSubmit }: Props) {
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const validProject = projects.some((project) => project.id === projectId);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !title.trim() || !validProject) return;
    if (await onSubmit({ title: title.trim(), projectId })) setTitle('');
  }
  return <form className="panel form-panel" onSubmit={handleSubmit}>
    <div className="panel-heading"><div><h2>New task</h2><p>Assign a task to an existing project.</p></div></div>
    <fieldset disabled={disabled || projects.length === 0}>
      <label htmlFor="task-title">Task title</label>
      <input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={80} placeholder="e.g. Review specification" />
      <label htmlFor="task-project">Project</label>
      <select id="task-project" required value={validProject ? projectId : ''} onChange={(e) => setProjectId(e.target.value)}>
        <option value="" disabled>Select a project</option>
        {projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}
      </select>
      <button className="button primary" type="submit" disabled={!title.trim() || !validProject}>Create task</button>
    </fieldset>
    {projects.length === 0 && <p className="muted small">Create or load a project before adding tasks.</p>}
  </form>;
}
