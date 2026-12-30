import type { Task } from "../shared/domain.ts";
import { projects as SEED_PROJECTS } from "../shared/projects.ts";
export { SEED_PROJECTS };
const ORIGINAL_TASKS: readonly Task[] = [
  { id: "t1", projectId: "p1", title: "Review requirements", status: "done" },
  { id: "t2", projectId: "p1", title: "Design homepage", status: "done" },
  {
    id: "t3",
    projectId: "p1",
    title: "Build navigation",
    status: "in_progress",
  },
  { id: "t4", projectId: "p1", title: "Accessibility review", status: "todo" },
  { id: "t5", projectId: "p2", title: "Create wireframes", status: "done" },
  {
    id: "t6",
    projectId: "p2",
    title: "Implement screens",
    status: "in_progress",
  },
  { id: "t7", projectId: "p2", title: "Prepare release", status: "todo" },
  { id: "t8", projectId: "p3", title: "Collect references", status: "done" },
  { id: "t9", projectId: "p3", title: "Define data model", status: "todo" },
];

// Vary project progress and give synthetic records recognizable work categories.
const categories = [
  [
    "Review page content",
    "Audit color contrast",
    "Prepare responsive layout",
    "Verify forms",
  ],
  [
    "Review screen states",
    "Implement test fixture",
    "Check release notes",
    "Validate offline view",
  ],
  ["Review references", "Curate dataset", "Check metadata", "Prepare findings"],
];
export const SEED_TASKS: readonly Task[] = [
  ...ORIGINAL_TASKS,
  ...Array.from(
    { length: 10_000 - ORIGINAL_TASKS.length },
    (_, index): Task => {
      const number = ORIGINAL_TASKS.length + index + 1;
      const p = index % SEED_PROJECTS.length;
      const round = Math.floor(index / SEED_PROJECTS.length);
      const step = round % 20;
      const done = [5, 11, 16][p];
      return {
        id: `t${number}`,
        projectId: SEED_PROJECTS[p].id,
        title: `${categories[p][round % categories[p].length]} · ${number}`,
        status:
          step < done
            ? "done"
            : step < done + [7, 5, 3][p]
              ? "in_progress"
              : "todo",
      };
    },
  ),
];
