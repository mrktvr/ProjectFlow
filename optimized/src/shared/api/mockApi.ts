import type { NewProject, NewTask, Project, RequestOptions, Task, TaskUpdate } from '../types/domain';
import { TASK_STATUSES } from '../types/domain';
import { SEED_PROJECTS, SEED_TASKS } from './seed';

/** Asynchronous in-memory API, deliberately not a real HTTP backend. */
export interface ProjectFlowApi {
  listProjects(options?: RequestOptions): Promise<Project[]>;
  createProject(input: NewProject): Promise<Project>;
  listTasks(options?: RequestOptions): Promise<Task[]>;
  createTask(input: NewTask): Promise<Task>;
  updateTaskStatus(input: TaskUpdate): Promise<Task>;
}

const copy = <T extends object>(item: T): T => ({ ...item });

export function createMockApi({ delayMs = 650 }: { delayMs?: number } = {}): ProjectFlowApi {
  const projects = SEED_PROJECTS.map(copy);
  const tasks = SEED_TASKS.map(copy);
  let nextProject = projects.length + 1;
  let nextTask = tasks.length + 1;

  async function wait(options?: RequestOptions) {
    await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
    if (options?.simulateError) throw new Error('Simulated API failure. Retry to recover.');
  }

  function requireTitle(value: string, label: string) {
    const result = value.trim();
    if (!result || result.length > 80) throw new Error(`${label} must contain 1–80 characters.`);
    return result;
  }

  return {
    async listProjects(options) {
      const start = performance.now();
      await wait(options);
      const result = projects.map(copy);
      performance.measure('api:listProjects', { start });
      return result;
    },
    async createProject(input) {
      await wait();
      const name = requireTitle(input.name, 'Project name');
      const description = input.description.trim();
      if (description.length > 240) throw new Error('Description must not exceed 240 characters.');
      if (projects.some((project) => project.name.toLowerCase() === name.toLowerCase())) {
        throw new Error('A project with this name already exists.');
      }
      const project: Project = { id: `p${nextProject++}`, name, description };
      projects.push(project);
      return copy(project);
    },
    async listTasks(options) {
      const start = performance.now();
      await wait(options);
      const result = tasks.map(copy);
      performance.measure('api:listTasks', { start });
      return result;
    },
    async createTask(input) {
      await wait();
      const title = requireTitle(input.title, 'Task title');
      if (!projects.some((project) => project.id === input.projectId)) {
        throw new Error('Select an existing project.');
      }
      const task: Task = { id: `t${nextTask++}`, projectId: input.projectId, title, status: 'todo' };
      tasks.push(task);
      return copy(task);
    },
    async updateTaskStatus(input) {
      const start = performance.now();
      await wait();
      const task = tasks.find((entry) => entry.id === input.id);
      if (!task) throw new Error('Task not found.');
      if (!TASK_STATUSES.includes(input.status)) throw new Error('Invalid task status.');
      task.status = input.status;
      const result = copy(task);
      performance.measure('api:updateTaskStatus', { start });
      return result;
    },
  };
}

export type ApiDependencies = { api: ProjectFlowApi };
