import type { Project } from "./domain.ts";
export const projects: readonly Project[] = [
  {
    archived: false,
    version: 1,
    id: "p1",
    name: "Website redesign",
    description: "Refresh the public website and improve navigation.",
  },
  {
    archived: false,
    version: 1,
    id: "p2",
    name: "Mobile app",
    description: "Deliver the first customer-facing mobile release.",
  },
  {
    archived: false,
    version: 1,
    id: "p3",
    name: "Research portal",
    description: "Organize research materials and project milestones.",
  },
];
