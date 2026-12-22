import { useState, type FormEvent } from 'react';
import type { NewProject } from '../../../shared/types/domain';

export function ProjectForm({ disabled, onSubmit }: { disabled: boolean; onSubmit: (input: NewProject) => Promise<boolean> }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !name.trim()) return;
    if (await onSubmit({ name: name.trim(), description: description.trim() })) {
      setName(''); setDescription('');
    }
  }
  return <form className="panel form-panel" onSubmit={handleSubmit}>
    <div className="panel-heading"><div><h2>New project</h2><p>Set up a workspace for related tasks.</p></div></div>
    <fieldset disabled={disabled}>
      <label htmlFor="project-name">Project name</label>
      <input id="project-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="e.g. Product launch" />
      <label htmlFor="project-description">Description <span className="muted">(optional)</span></label>
      <textarea id="project-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={240} placeholder="What are we working on?" />
      <button className="button primary" type="submit" disabled={!name.trim()}>Create project</button>
    </fieldset>
  </form>;
}
