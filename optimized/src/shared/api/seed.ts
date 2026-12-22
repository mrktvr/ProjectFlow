import type { Project, Task } from '../types/domain';

export const SEED_PROJECTS: readonly Project[] = [
  { id: 'p1', name: 'Website redesign', description: 'Refresh the public website and improve navigation.' },
  { id: 'p2', name: 'Mobile app', description: 'Deliver the first customer-facing mobile release.' },
  { id: 'p3', name: 'Research portal', description: 'Organize research materials and project milestones.' },
];

const ORIGINAL_TASKS: readonly Task[] = [
  { id: 't1', projectId: 'p1', title: 'Review requirements', status: 'done' },
  { id: 't2', projectId: 'p1', title: 'Design homepage', status: 'done' },
  { id: 't3', projectId: 'p1', title: 'Build navigation', status: 'in_progress' },
  { id: 't4', projectId: 'p1', title: 'Accessibility review', status: 'todo' },
  { id: 't5', projectId: 'p2', title: 'Create wireframes', status: 'done' },
  { id: 't6', projectId: 'p2', title: 'Implement screens', status: 'in_progress' },
  { id: 't7', projectId: 'p2', title: 'Prepare release', status: 'todo' },
  { id: 't8', projectId: 'p3', title: 'Collect references', status: 'done' },
  { id: 't9', projectId: 'p3', title: 'Define data model', status: 'todo' },
];

// Rotate statuses after each group of three to avoid coupling status to project.
const statuses = ['todo', 'in_progress', 'done'] as const;
export const SEED_TASKS: readonly Task[] = [
  ...ORIGINAL_TASKS,
  ...Array.from({ length: 10_000 - ORIGINAL_TASKS.length }, (_, index): Task => {
    const number = ORIGINAL_TASKS.length + index + 1;
    return {
      id: `t${number}`,
      projectId: SEED_PROJECTS[index % SEED_PROJECTS.length].id,
      title: `Work item ${String(number).padStart(5, '0')}`,
      status: statuses[Math.floor(index / SEED_PROJECTS.length) % statuses.length],
    };
  }),
];
