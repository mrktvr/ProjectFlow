import { describe, expect, it } from 'vitest';
import { makeStore } from '../src/app/store';
import { createMockApi, STORAGE_KEY } from '../src/shared/api/mockApi';
import {
  fetchProjects,
  addProject,
  editProject,
  deleteProject,
} from '../src/features/projects/model/projectsThunks';
import {
  fetchTasks,
  addTask,
  changeTaskStatus,
  editTask,
  deleteTask,
} from '../src/features/tasks/model/tasksThunks';
import { selectAnalytics } from '../src/features/analytics/model/analyticsSelectors';

const newStore = () => makeStore(createMockApi({ delayMs: 0 }));
async function loadedStore() {
  const store = newStore();
  await Promise.all([store.dispatch(fetchProjects()), store.dispatch(fetchTasks())]);
  return store;
}

describe('ProjectFlow Redux integration', () => {
  it('transitions idle → loading → succeeded and derives initial analytics', async () => {
    const store = newStore();
    expect(store.getState().tasks.load.status).toBe('idle');
    const loading = store.dispatch(fetchTasks());
    expect(store.getState().tasks.load.status).toBe('loading');
    expect(fetchTasks.fulfilled.match(await loading)).toBe(true);
    await store.dispatch(fetchProjects());
    expect(store.getState().tasks.load.status).toBe('succeeded');
    expect(selectAnalytics(store.getState()).completion).toBe(44);
  });

  it('keeps the previous snapshot on failed reload and recovers on retry', async () => {
    const store = await loadedStore();
    const before = store.getState().tasks.items;
    const action = await store.dispatch(fetchTasks({ simulateError: true }));
    expect(fetchTasks.rejected.match(action)).toBe(true);
    expect(store.getState().tasks.load.status).toBe('failed');
    expect(store.getState().tasks.load.error).toContain('Simulated API failure');
    expect(store.getState().tasks.items).toEqual(before);
    await store.dispatch(fetchTasks());
    expect(store.getState().tasks.load).toEqual({ status: 'succeeded', error: null });
  });

  it('shares a newly created project and task via state and derives completion from confirmed writes', async () => {
    const store = await loadedStore();
    const project = await store.dispatch(addProject({ name: 'Demo', description: '' })).unwrap();
    const task = await store.dispatch(addTask({ title: 'Finish A1', projectId: project.id })).unwrap();
    expect(selectAnalytics(store.getState()).taskCount).toBe(10);
    expect(selectAnalytics(store.getState()).completion).toBe(40);
    const pending = store.dispatch(changeTaskStatus({ id: task.id, status: 'done' }));
    expect(store.getState().tasks.mutation.status).toBe('loading');
    expect(selectAnalytics(store.getState()).completion).toBe(40);
    await pending.unwrap();
    expect(store.getState().tasks.mutation.status).toBe('succeeded');
    expect(selectAnalytics(store.getState()).completion).toBe(50);
    expect(
      selectAnalytics(store.getState()).progress.find((item) => item.id === project.id)?.percent,
    ).toBe(100);
  });

  it('prevents overlapping writes and reloads within a feature', async () => {
    const store = await loadedStore();
    const pending = store.dispatch(changeTaskStatus({ id: 't3', status: 'done' }));
    const skippedWrite = await store.dispatch(changeTaskStatus({ id: 't4', status: 'done' }));
    const skippedLoad = await store.dispatch(fetchTasks());
    expect(changeTaskStatus.rejected.match(skippedWrite) && skippedWrite.meta.condition).toBe(true);
    expect(fetchTasks.rejected.match(skippedLoad) && skippedLoad.meta.condition).toBe(true);
    expect(store.getState().tasks.mutation.status).toBe('loading');
    await pending.unwrap();
    expect(store.getState().tasks.items.find((task) => task.id === 't3')?.status).toBe('done');
    expect(store.getState().tasks.items.find((task) => task.id === 't4')?.status).toBe('todo');
  });

  it('does not allow duplicate initial requests to override a pending request', async () => {
    const store = newStore();
    const first = store.dispatch(fetchProjects());
    const second = await store.dispatch(fetchProjects());
    expect(fetchProjects.rejected.match(second) && second.meta.condition).toBe(true);
    expect(store.getState().projects.load.status).toBe('loading');
    await first.unwrap();
    expect(store.getState().projects.items).toHaveLength(3);
  });

  it('records write errors without changing the existing task list', async () => {
    const store = await loadedStore();
    const before = store.getState().tasks.items;
    const result = await store.dispatch(addTask({ title: 'Missing project', projectId: 'missing' }));
    expect(addTask.rejected.match(result)).toBe(true);
    expect(store.getState().tasks.mutation.status).toBe('failed');
    expect(store.getState().tasks.items).toEqual(before);
    const recovered = await store.dispatch(addTask({ title: 'Valid task', projectId: 'p1' }));
    expect(addTask.fulfilled.match(recovered)).toBe(true);
    expect(store.getState().tasks.mutation.status).toBe('succeeded');
  });
});

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, data: string) => {
      entries.set(key, data);
    },
  };
}

describe('ProjectFlow editing and persistence', () => {
  it('restores the fourth project, edited task and completion after a new store is created', async () => {
    const storage = memoryStorage();
    const open = async () => {
      const store = makeStore(createMockApi({ storage, delayMs: 0 }));
      await Promise.all([
        store.dispatch(fetchProjects()).unwrap(),
        store.dispatch(fetchTasks()).unwrap(),
      ]);
      return store;
    };
    const first = await open();
    const p = await first.dispatch(addProject({ name: 'Demo', description: '' })).unwrap();
    const updated = await first.dispatch(editProject({ ...p, name: 'Demo day' })).unwrap();
    const t = await first.dispatch(addTask({ projectId: p.id, title: 'Draft' })).unwrap();
    expect(t).toMatchObject({ priority: 'medium', dueDate: '', status: 'todo' });
    const task = await first
      .dispatch(
        editTask({
          ...t,
          title: 'Present demo',
          priority: 'high',
          dueDate: '2028-02-29',
          status: 'in_progress',
        }),
      )
      .unwrap();
    await first.dispatch(changeTaskStatus({ id: t.id, status: 'done' })).unwrap();

    const second = await open();
    expect(second.getState().projects.items).toHaveLength(4);
    expect(second.getState().projects.items).toContainEqual(updated);
    expect(second.getState().tasks.items).toContainEqual({ ...task, status: 'done' });
    expect(selectAnalytics(second.getState()).completion).toBe(50);
    await second.dispatch(deleteTask(t.id)).unwrap();
    await second.dispatch(deleteProject(p.id)).unwrap();

    const third = await open();
    expect(third.getState().projects.items).toHaveLength(3);
    expect(third.getState().tasks.items).toHaveLength(9);
    expect(selectAnalytics(third.getState()).completion).toBe(44);
    const next = await third.dispatch(addProject({ name: 'Demo day', description: '' })).unwrap();
    expect(next.id).not.toBe(p.id);
  });

  it('protects a project with linked tasks until they are reassigned', async () => {
    const store = await loadedStore();
    const p = await store.dispatch(addProject({ name: 'Drafts', description: '' })).unwrap();
    const t = await store
      .dispatch(addTask({ projectId: p.id, title: 'Move me', status: 'done' }))
      .unwrap();
    await expect(store.dispatch(deleteProject(p.id)).unwrap()).rejects.toMatch(/Move or delete/);
    expect(store.getState().projects.items).toContainEqual(p);
    await store.dispatch(editTask({ ...t, projectId: 'p1' })).unwrap();
    await store.dispatch(deleteProject(p.id)).unwrap();
    expect(store.getState().projects.items).not.toContainEqual(p);
    expect(selectAnalytics(store.getState()).progress.find((item) => item.id === 'p1')?.percent).toBe(
      60,
    );
    expect(store.getState().projects.mutation.status).toBe('succeeded');
  });

  it('does not publish a change if local storage is full', async () => {
    const storage = memoryStorage();
    const store = makeStore(createMockApi({ storage, delayMs: 0 }));
    await store.dispatch(fetchProjects()).unwrap();
    const before = storage.getItem(STORAGE_KEY);
    storage.setItem = () => {
      throw new Error('Quota exceeded');
    };
    const failed = await store.dispatch(addProject({ name: 'Write failed', description: '' }));
    expect(addProject.rejected.match(failed)).toBe(true);
    expect(store.getState().projects.mutation.error).toMatch(/save locally/);
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
    await store.dispatch(fetchProjects()).unwrap();
    expect(store.getState().projects.items).toHaveLength(3);
  });

  it('surfaces blocked storage and retries when the browser grants access', async () => {
    const storage = memoryStorage();
    const read = storage.getItem;
    storage.getItem = () => {
      throw new Error('Blocked');
    };
    const store = makeStore(createMockApi({ storage, delayMs: 0 }));
    await store.dispatch(fetchProjects());
    expect(store.getState().projects.load.status).toBe('failed');
    expect(store.getState().projects.load.error).toMatch(/storage is unavailable/);
    expect(read(STORAGE_KEY)).toBeNull();
    storage.getItem = read;
    await store.dispatch(fetchProjects()).unwrap();
    expect(store.getState().projects.items).toHaveLength(3);
  });

  it('rejects corrupted storage without resetting it, then retries after repair', async () => {
    const storage = memoryStorage();
    const service = createMockApi({ storage, delayMs: 0 });
    await service.listProjects();
    const valid = storage.getItem(STORAGE_KEY)!;
    const corrupted = JSON.parse(valid);
    corrupted.tasks[0].projectId = 'p999';
    const fresh = createMockApi({ storage, delayMs: 0 });
    for (const raw of ['{', JSON.stringify(corrupted)]) {
      storage.setItem(STORAGE_KEY, raw);
      await expect(fresh.listTasks()).rejects.toThrow(/unreadable/);
      expect(storage.getItem(STORAGE_KEY)).toBe(raw);
    }
    storage.setItem(STORAGE_KEY, valid);
    await expect(fresh.listTasks()).resolves.toHaveLength(9);
  });

  it('refuses writes from a stale tab instead of overwriting a newer snapshot', async () => {
    const storage = memoryStorage();
    const tab = () => createMockApi({ storage, delayMs: 0 });
    const first = tab();
    const second = tab();
    await first.listProjects();
    await second.listProjects();
    const saved = await first.createProject({ name: 'Current', description: '' });
    await expect(second.createProject({ name: 'Stale', description: '' })).rejects.toThrow(
      /another tab/,
    );
    expect(await tab().listProjects()).toContainEqual(saved);
  });

  it('rejects invalid metadata and duplicate names without changing the last confirmed snapshot', async () => {
    const store = await loadedStore();
    const previous = store.getState();
    const [first, second] = previous.projects.items;
    await expect(
      store.dispatch(editProject({ ...second, name: first.name.toUpperCase() })).unwrap(),
    ).rejects.toMatch(/already exists/);
    const task = previous.tasks.items[0];
    await expect(store.dispatch(editTask({ ...task, dueDate: '2027-02-29' })).unwrap()).rejects.toMatch(
      /valid due date/,
    );
    await expect(store.dispatch(editTask({ ...task, projectId: 'missing' })).unwrap()).rejects.toMatch(
      /existing project/,
    );
    expect(store.getState().projects.items).toEqual(previous.projects.items);
    expect(store.getState().tasks.items).toEqual(previous.tasks.items);
  });

  it('ensures that a project deletion racing a task creation cannot orphan a task', async () => {
    const store = await loadedStore();
    const p = await store.dispatch(addProject({ name: 'Concurrent', description: '' })).unwrap();
    const outcomes = await Promise.allSettled([
      store.dispatch(deleteProject(p.id)).unwrap(),
      store.dispatch(addTask({ projectId: p.id, title: 'Race' })).unwrap(),
    ]);
    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    const { projects, tasks } = store.getState();
    expect(tasks.items.every((t) => projects.items.some((project) => project.id === t.projectId))).toBe(
      true,
    );
  });
});
