import type { Overview } from "./access.ts";
export function summarizeReports(rows: Overview[]) {
  const count = rows.reduce(
    (sum, row) =>
      sum + row.counts.done + row.counts.todo + row.counts.in_progress,
    0,
  );
  const done = rows.reduce((sum, row) => sum + row.counts.done, 0);
  const overdue = rows.reduce((sum, row) => sum + row.overdue, 0);
  const workload = new Map<
    string,
    {
      id: string;
      name: string;
      total: number;
      done: number;
      overdue: number;
    }
  >();
  for (const row of rows)
    for (const person of row.workload) {
      const previous = workload.get(person.id) || {
        id: person.id,
        name: person.name,
        total: 0,
        done: 0,
        overdue: 0,
      };
      previous.total +=
        person.counts.done + person.counts.todo + person.counts.in_progress;
      previous.done += person.counts.done;
      previous.overdue += person.overdue;
      workload.set(person.id, previous);
    }
  return { count, done, overdue, workload: [...workload.values()] };
}
