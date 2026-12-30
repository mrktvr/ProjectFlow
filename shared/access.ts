import type { Priority, Task, TaskStatus } from "./domain.ts";
export const roles = ["Administrator", "Manager", "Regular User"] as const;
export type Role = (typeof roles)[number];
export type Person = { id: string; name: string; role: Role };
export type TaskFields = {
  title: string;
  status: TaskStatus;
  owner: string;
  description: string;
  priority: Priority;
  dueDate: string;
};
export type Item = Task & TaskFields & { version: number };
export const policy = {
  Administrator: { all: true, reports: true, access: true, manage: true },
  Manager: { all: true, reports: true, access: false, manage: true },
  "Regular User": { all: false, reports: false, access: false, manage: false },
};
export function canRead(user: Person, t: Item) {
  return policy[user.role].all || t.owner === user.id;
}
export type Counts = Record<TaskStatus, number>;
export type Workload = {
  id: string;
  name: string;
  counts: Counts;
  overdue: number;
};
export type Overview = {
  id: string;
  name: string;
  counts: Counts;
  archived: boolean;
  overdue: number;
  workload: Workload[];
};
export type Page = {
  items: Item[];
  total: number;
  page: number;
  counts: Counts;
};
export const pageSize = 8;
export const people: Person[] = [
  { id: "aya", name: "Aya Kim", role: "Administrator" },
  { id: "max", name: "Max Reed", role: "Manager" },
  { id: "lea", name: "Lea Park", role: "Regular User" },
];
