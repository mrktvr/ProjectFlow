import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './hooks';
import { fetchProjects } from '../features/projects/model/projectsThunks';
import { fetchTasks, changeTaskStatus } from '../features/tasks/model/tasksThunks';
import type { TaskStatus } from '../shared/types/domain';

export function useWorkspace() {
  const dispatch = useAppDispatch();
  const projects = useAppSelector((s) => s.projects);
  const tasks = useAppSelector((s) => s.tasks);
  const reload = useCallback(
    (simulateError = false) => {
      void dispatch(fetchProjects());
      void dispatch(fetchTasks({ simulateError }));
    },
    [dispatch],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  const error = projects.load.error || tasks.load.error;
  const ready = [projects, tasks].every((x) => x.load.status === 'succeeded');
  const writing = [projects, tasks].some((x) => x.mutation.status === 'loading');
  return { projects: projects.items, tasks: tasks.items, reload, error, ready, writing };
}

export function useMoveTask() {
  const dispatch = useAppDispatch();
  const moving = useAppSelector((s) => s.tasks.mutation.status === 'loading');
  return {
    moving,
    move: (id: string, status: TaskStatus) => dispatch(changeTaskStatus({ id, status })).unwrap(),
  };
}
