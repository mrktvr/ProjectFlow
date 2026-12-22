export interface Project {
  id: string;
  name: string;
  description: string;
}

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface Task {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
}

export type NewProject = Pick<Project, 'name' | 'description'>;
export type NewTask = Pick<Task, 'projectId' | 'title'>;
export type TaskUpdate = Pick<Task, 'id' | 'status'>;
export type RequestOptions = { simulateError?: boolean };

export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To do', in_progress: 'In progress', done: 'Done',
};
