import type { Project, Task, TaskStatus } from '../../../shared/types/domain';

export function calculateAnalytics(projects: readonly Project[], tasks: readonly Task[]) {
  const counts: Record<TaskStatus, number> = { todo: 0, in_progress: 0, done: 0 };
  const byProject = new Map<string, { total: number; done: number }>();
  for (const task of tasks) {
    counts[task.status] += 1;
    const entry = byProject.get(task.projectId) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (task.status === 'done') entry.done += 1;
    byProject.set(task.projectId, entry);
  }
  const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
  return {
    projectCount: projects.length,
    taskCount: tasks.length,
    counts,
    completion: percent(counts.done, tasks.length),
    progress: projects.map((project) => {
      const { total, done } = byProject.get(project.id) ?? { total: 0, done: 0 };
      return { id: project.id, name: project.name, total, done, percent: percent(done, total) };
    }),
  };
}

export type Analytics = ReturnType<typeof calculateAnalytics>;
