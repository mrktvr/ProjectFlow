import type { Project, Task } from '../types/domain';
import { dateKey } from '../dates';

export const SEED_PROJECTS: readonly Project[] = [
  {
    id: 'p1',
    name: 'Summit website',
    description: 'Launch a new home for our hiking club with routes and trip sign-ups.',
  },
  {
    id: 'p2',
    name: 'Tide photo book',
    description: 'Turn a summer of coastal photography into a small print edition.',
  },
  {
    id: 'p3',
    name: 'Grove field guide',
    description: 'Map the woodland trail and illustrate the trees along the way.',
  },
];

// On first use, give the sample workspace dates near the local day.
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return dateKey(d);
};
export const SEED_TASKS: readonly Task[] = [
  {
    id: 't1',
    projectId: 'p1',
    title: 'Review requirements',
    status: 'done',
    priority: 'low',
    dueDate: day(-4),
  },
  {
    id: 't2',
    projectId: 'p1',
    title: 'Design homepage',
    status: 'done',
    priority: 'high',
    dueDate: day(-2),
  },
  {
    id: 't3',
    projectId: 'p1',
    title: 'Build navigation',
    status: 'in_progress',
    priority: 'high',
    dueDate: day(0),
  },
  {
    id: 't4',
    projectId: 'p1',
    title: 'Check keyboard access',
    status: 'todo',
    priority: 'medium',
    dueDate: day(3),
  },
  {
    id: 't5',
    projectId: 'p2',
    title: 'Select cover photo',
    status: 'done',
    priority: 'medium',
    dueDate: day(-1),
  },
  {
    id: 't6',
    projectId: 'p2',
    title: 'Lay out the first chapter',
    status: 'in_progress',
    priority: 'medium',
    dueDate: day(1),
  },
  {
    id: 't7',
    projectId: 'p2',
    title: 'Order a print proof',
    status: 'todo',
    priority: 'low',
    dueDate: day(6),
  },
  {
    id: 't8',
    projectId: 'p3',
    title: 'Walk the trail',
    status: 'done',
    priority: 'low',
    dueDate: day(-1),
  },
  {
    id: 't9',
    projectId: 'p3',
    title: 'Sketch the trail map',
    status: 'todo',
    priority: 'high',
    dueDate: day(2),
  },
];
