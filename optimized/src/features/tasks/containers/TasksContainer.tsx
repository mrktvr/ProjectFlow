import { useCallback, useMemo, useState } from 'react';
import type { TaskStatus } from '../../../shared/types/domain';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectProjects, selectProjectsLoad } from '../../projects/model/projectsSelectors';
import { LoadToolbar } from '../../../shared/ui/LoadToolbar';
import { TaskForm } from '../components/TaskForm';
import { TaskList } from '../components/TaskList';
import { selectTasks, selectTasksLoad, selectTasksMutation } from '../model/tasksSelectors';
import { addTask, changeTaskStatus, fetchTasks } from '../model/tasksThunks';

export function TasksContainer() {
  const dispatch = useAppDispatch();
  const projects = useAppSelector(selectProjects);
  const projectsLoad = useAppSelector(selectProjectsLoad);
  const tasks = useAppSelector(selectTasks);
  const load = useAppSelector(selectTasksLoad);
  const mutation = useAppSelector(selectTasksMutation);
  const [filter, setFilter] = useState('all');
  const activeFilter = projects.some((project) => project.id === filter) ? filter : 'all';
  const onStatus = useCallback((id: string, status: TaskStatus) => {
    void dispatch(changeTaskStatus({ id, status }));
  }, [dispatch]);
  const visibleTasks = useMemo(() =>
    activeFilter === 'all' ? tasks : tasks.filter((task) => task.projectId === activeFilter),
    [tasks, activeFilter]);
  const disabled = load.status !== 'succeeded' || mutation.status === 'loading';
  return <section aria-labelledby="tasks-heading">
    <div className="page-heading"><p className="eyebrow">Workspace / Tasks</p><h1 id="tasks-heading">Tasks</h1><p>Track work and move tasks through their lifecycle.</p></div>
    <LoadToolbar load={load} mutation={mutation} onReload={(simulateError) => { void dispatch(fetchTasks({ simulateError })); }} />
    {projectsLoad.status !== 'succeeded' && <p className="feedback loading">Project data is not ready. Open Projects to reload or retry before creating tasks.</p>}
    <div className="split-layout tasks-layout">
      <TaskList tasks={visibleTasks} projects={projects} filter={activeFilter} onFilter={setFilter} disabled={disabled} onStatus={onStatus} />
      <TaskForm projects={projects} disabled={disabled || projectsLoad.status !== 'succeeded'} onSubmit={async (input) => addTask.fulfilled.match(await dispatch(addTask(input)))} />
    </div>
  </section>;
}
