export interface Project {
  id: string;
  name: string;
  description: string;
}

export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
};

export const PRIORITIES = ['low', 'medium', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Task {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  /** Calendar date (YYYY-MM-DD), or an empty string when unscheduled. */
  dueDate: string;
}

export type NewProject = Omit<Project, 'id'>;
export type NewTask = Pick<Task, 'projectId' | 'title'> &
  Partial<Pick<Task, 'priority' | 'dueDate' | 'status'>>;
export type TaskUpdate = Pick<Task, 'id' | 'status'>;
export type RequestOptions = { simulateError?: boolean };
