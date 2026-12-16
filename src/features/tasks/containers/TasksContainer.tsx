import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { boardLink, navigate } from '../../../app/navigation';
import { useMoveTask } from '../../../app/useWorkspace';
import { selectProjects } from '../../projects/model/projectsSelectors';
import { selectTasks } from '../model/tasksSelectors';
import type { Task, TaskStatus } from '../../../shared/types/domain';
import { TaskList } from '../components/TaskList';

export function TasksContainer({
  projectId,
  onEdit,
}: {
  projectId: string;
  onEdit: (task?: Task, status?: TaskStatus) => void;
}) {
  const projects = useAppSelector(selectProjects);
  const tasks = useAppSelector(selectTasks);
  const { moving, move } = useMoveTask();
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const selected = projects.find((p) => p.id === projectId);
  const visible = tasks.filter(
    (t) =>
      (!selected || t.projectId === selected.id) &&
      t.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const update = async (id: string, status: TaskStatus) => {
    if (moving || tasks.find((t) => t.id === id)?.status === status) return;
    setError('');
    try {
      await move(id, status);
    } catch (e) {
      setError(typeof e === 'string' ? e : 'Could not move this task.');
    }
  };
  return (
    <>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      {projectId && !selected && <p className="warning">Project unavailable. Showing all tasks.</p>}
      <TaskList
        tasks={visible}
        projects={projects}
        selected={selected?.id ?? ''}
        onFilter={(id) => navigate(boardLink(id))}
        query={query}
        onSearch={setQuery}
        onEdit={onEdit}
        busy={moving}
        onMove={update}
      />
    </>
  );
}
