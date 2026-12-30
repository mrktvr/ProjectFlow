export interface Project {
  id: string;
  name: string;
  description: string;
  archived: boolean;
  version: number;
}

export type TaskStatus = "todo" | "in_progress" | "done";
export type Priority = (typeof PRIORITIES)[number];
export interface Task {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
}
export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};
export const PRIORITIES = ["low", "medium", "high"] as const;
export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};
