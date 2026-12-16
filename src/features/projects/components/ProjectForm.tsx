import { useState } from 'react';
import type { Project } from '../../../shared/types/domain';
import { Editor } from '../../../shared/ui/Editor';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { editProject, addProject, deleteProject } from '../model/projectsThunks';

export function ProjectForm({ project, close }: { project?: Project; close: () => void }) {
  const dispatch = useAppDispatch();
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const linked = useAppSelector((s) => s.tasks.items.some((t) => t.projectId === project?.id));
  return (
    <Editor
      item="project"
      name={project?.name}
      close={close}
      onSave={() =>
        project
          ? dispatch(editProject({ id: project.id, name, description })).unwrap()
          : dispatch(addProject({ name, description })).unwrap()
      }
      onRemove={project ? () => dispatch(deleteProject(project.id)).unwrap() : undefined}
      deletionGuard={
        linked ? 'Move or delete the linked tasks before deleting this project.' : undefined
      }
    >
      <label>
        Project name
        <input
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Autumn exhibition"
        />
      </label>
      <label>
        Description
        <textarea
          maxLength={240}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What are you working toward?"
        />
      </label>
    </Editor>
  );
}
