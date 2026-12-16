import type { NewProject, NewTask, Project, RequestOptions, Task, TaskUpdate } from '../types/domain';
import { PRIORITIES, TASK_STATUSES } from '../types/domain';
import { SEED_PROJECTS, SEED_TASKS } from './seed';

export interface ProjectFlowApi {
  listProjects(options?: RequestOptions): Promise<Project[]>;
  createProject(input: NewProject): Promise<Project>;
  updateProject(input: Project): Promise<Project>;
  deleteProject(id: string): Promise<string>;
  listTasks(options?: RequestOptions): Promise<Task[]>;
  createTask(input: NewTask): Promise<Task>;
  updateTask(input: Task): Promise<Task>;
  updateTaskStatus(input: TaskUpdate): Promise<Task>;
  deleteTask(id: string): Promise<string>;
}

export type ApiDependencies = { api: ProjectFlowApi };
export const STORAGE_KEY = 'projectflow.workspace.v1';
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
type ApiOptions = { delayMs?: number; storage?: StoragePort | 'browser' };
type Workspace = { projects: Project[]; tasks: Task[]; nextProject: number; nextTask: number };

function title(value: string, label: string) {
  const text = value.trim();
  if (!text || text.length > 80) throw new Error(`${label} must contain 1–80 characters.`);
  return text;
}

function projectFields(input: NewProject): NewProject {
  const name = title(input.name, 'Project name');
  const description = input.description.trim();
  if (description.length > 240) throw new Error('Description must not exceed 240 characters.');
  return { name, description };
}

function taskFields(input: NewTask, projects: Project[]): Omit<Task, 'id'> {
  const { projectId, status = 'todo', priority = 'medium', dueDate = '' } = input;
  if (!projects.some((p) => p.id === projectId)) throw new Error('Select an existing project.');
  if (!TASK_STATUSES.includes(status)) throw new Error('Invalid task status.');
  if (!PRIORITIES.includes(priority)) throw new Error('Invalid priority.');
  if (dueDate !== '') {
    // Compare the UTC round trip to reject e.g. February 30 without shifting a local date.
    const date = new Date(dueDate + 'T00:00:00Z');
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== dueDate ||
      dueDate.startsWith('0000')
    ) {
      throw new Error('Choose a valid due date.');
    }
  }
  return { title: title(input.title, 'Task title'), projectId, status, priority, dueDate };
}

function uniqueIdSet(items: { id: string }[], prefix: string, next: number) {
  const ids = new Set(items.map((item) => item.id));
  return (
    Number.isSafeInteger(next) &&
    next >= 1 &&
    ids.size === items.length &&
    items.every(
      ({ id }) => id.startsWith(prefix) && /^[1-9]\d*$/.test(id.slice(1)) && Number(id.slice(1)) < next,
    )
  );
}

function restore(raw: string): Workspace {
  try {
    const data: Workspace = JSON.parse(raw);
    const { projects, tasks, nextProject, nextTask } = data;
    if (!uniqueIdSet(projects, 'p', nextProject) || !uniqueIdSet(tasks, 't', nextTask))
      throw new Error();
    const cleanProjects = projects.map((p) => ({ id: p.id, ...projectFields(p) }));
    const names = new Set(cleanProjects.map((p) => p.name.toLowerCase()));
    if (names.size !== projects.length) throw new Error();
    const cleanTasks = tasks.map((t) => {
      if (t.status === undefined || t.dueDate === undefined || t.priority === undefined)
        throw new Error();
      return { id: t.id, ...taskFields(t, cleanProjects) };
    });
    return { projects: cleanProjects, tasks: cleanTasks, nextProject, nextTask };
  } catch {
    throw new Error('The saved workspace is unreadable. Existing data was left untouched.');
  }
}

const copy = <T extends object>(value: T): T => ({ ...value });

/** Each test gets an isolated instance. Only the app store opts into browser persistence. */
export function createMockApi({ delayMs = 350, storage }: ApiOptions = {}): ProjectFlowApi {
  let workspace: Workspace | undefined;
  let previous: string | null = null;

  function current(): Workspace {
    let raw: string | null;
    try {
      const target = storage === 'browser' ? window.localStorage : storage;
      raw = target?.getItem(STORAGE_KEY) ?? null;
    } catch {
      throw new Error('Local storage is unavailable. Allow site storage and retry.');
    }
    if (workspace) {
      if (storage && raw !== previous)
        throw new Error('The workspace changed in another tab. Refresh the page.');
      return workspace;
    }
    if (raw !== null) {
      workspace = restore(raw);
      previous = raw;
      return workspace;
    }
    return save({
      projects: SEED_PROJECTS.map(copy),
      tasks: SEED_TASKS.map(copy),
      nextProject: SEED_PROJECTS.length + 1,
      nextTask: SEED_TASKS.length + 1,
    });
  }

  function save(next: Workspace) {
    // Publish to memory only after a successful write of the entire workspace.
    if (storage) {
      const raw = JSON.stringify(next);
      try {
        const target = storage === 'browser' ? window.localStorage : storage;
        target.setItem(STORAGE_KEY, raw);
      } catch {
        throw new Error('Could not save locally. Check browser storage permissions and free space.');
      }
      previous = raw;
    }
    workspace = next;
    return next;
  }

  async function wait(options?: RequestOptions) {
    await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
    if (options?.simulateError) throw new Error('Simulated API failure. Retry to recover.');
  }

  // Read, validate and commit synchronously after the delay. Tasks and projects share one snapshot.
  function writeProject(input: NewProject, id?: string) {
    const db = current();
    const { name, description } = projectFields(input);
    if (id !== undefined && !db.projects.some((p) => p.id === id)) throw new Error('Project not found.');
    if (db.projects.some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('A project with this name already exists.');
    }
    const project = { id: id ?? `p${db.nextProject}`, name, description };
    const projects =
      id === undefined ? [...db.projects, project] : db.projects.map((p) => (p.id === id ? project : p));
    save({ ...db, projects, nextProject: id === undefined ? db.nextProject + 1 : db.nextProject });
    return copy(project);
  }

  function writeTask(input: NewTask, id?: string) {
    const db = current();
    if (id !== undefined && !db.tasks.some((t) => t.id === id)) throw new Error('Task not found.');
    const task = { id: id ?? `t${db.nextTask}`, ...taskFields(input, db.projects) };
    const tasks = id === undefined ? [...db.tasks, task] : db.tasks.map((t) => (t.id === id ? task : t));
    save({ ...db, tasks, nextTask: id === undefined ? db.nextTask + 1 : db.nextTask });
    return copy(task);
  }

  return {
    async listProjects(options) {
      await wait(options);
      return current().projects.map(copy);
    },
    async createProject(input) {
      await wait();
      return writeProject(input);
    },
    async updateProject(input) {
      await wait();
      if (!input.id) throw new Error('Project not found.');
      return writeProject(input, input.id);
    },
    async deleteProject(id) {
      await wait();
      const db = current();
      if (!db.projects.some((p) => p.id === id)) throw new Error('Project not found.');
      if (db.tasks.some((t) => t.projectId === id))
        throw new Error('Move or delete this project’s tasks first.');
      save({ ...db, projects: db.projects.filter((p) => p.id !== id) });
      return id;
    },
    async listTasks(options) {
      await wait(options);
      return current().tasks.map(copy);
    },
    async createTask(input) {
      await wait();
      return writeTask(input);
    },
    async updateTask(input) {
      await wait();
      if (!input.id) throw new Error('Task not found.');
      return writeTask(input, input.id);
    },
    async updateTaskStatus({ id, status }) {
      await wait();
      const task = current().tasks.find((t) => t.id === id);
      if (!task) throw new Error('Task not found.');
      return writeTask({ ...task, status }, id);
    },
    async deleteTask(id) {
      await wait();
      const db = current();
      if (!db.tasks.some((t) => t.id === id)) throw new Error('Task not found.');
      save({ ...db, tasks: db.tasks.filter((t) => t.id !== id) });
      return id;
    },
  };
}
