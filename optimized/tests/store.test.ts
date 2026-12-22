/// <reference path="./node-test.d.ts" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { makeStore } from '../src/app/store';
import { createMockApi } from '../src/shared/api/mockApi';
import { fetchProjects, addProject } from '../src/features/projects/model/projectsThunks';
import { fetchTasks, addTask, changeTaskStatus } from '../src/features/tasks/model/tasksThunks';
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
    assert.equal(store.getState().tasks.load.status, 'idle');
    const loading = store.dispatch(fetchTasks());
    assert.equal(store.getState().tasks.load.status, 'loading');
    assert.equal(fetchTasks.fulfilled.match(await loading), true);
    await store.dispatch(fetchProjects());
    assert.equal(store.getState().tasks.load.status, 'succeeded');
    assert.equal(selectAnalytics(store.getState()).completion, 33);
  });

  it('keeps the previous snapshot on failed reload and recovers on retry', async () => {
    const store = await loadedStore();
    const before = store.getState().tasks.items;
    const action = await store.dispatch(fetchTasks({ simulateError: true }));
    assert.equal(fetchTasks.rejected.match(action), true);
    assert.equal(store.getState().tasks.load.status, 'failed');
    assert.match(store.getState().tasks.load.error ?? '', /Simulated API failure/);
    assert.deepEqual(store.getState().tasks.items, before);
    await store.dispatch(fetchTasks());
    assert.deepEqual(store.getState().tasks.load, { status: 'succeeded', error: null });
  });

  it('shares a newly created project and task via state and derives completion from confirmed writes', async () => {
    const store = await loadedStore();
    const project = await store.dispatch(addProject({ name: 'Demo', description: '' })).unwrap();
    const task = await store.dispatch(addTask({ title: 'Finish A1', projectId: project.id })).unwrap();
    assert.equal(selectAnalytics(store.getState()).taskCount, 10001);
    assert.equal(selectAnalytics(store.getState()).counts.done, 3334);
    const pending = store.dispatch(changeTaskStatus({ id: task.id, status: 'done' }));
    assert.equal(store.getState().tasks.mutation.status, 'loading');
    assert.equal(selectAnalytics(store.getState()).counts.done, 3334);
    await pending.unwrap();
    assert.equal(store.getState().tasks.mutation.status, 'succeeded');
    assert.equal(selectAnalytics(store.getState()).counts.done, 3335);
    assert.equal(selectAnalytics(store.getState()).progress.find((item) => item.id === project.id)?.percent, 100);
  });

  it('prevents overlapping writes and reloads within a feature', async () => {
    const store = await loadedStore();
    const pending = store.dispatch(changeTaskStatus({ id: 't3', status: 'done' }));
    const skippedWrite = await store.dispatch(changeTaskStatus({ id: 't4', status: 'done' }));
    const skippedLoad = await store.dispatch(fetchTasks());
    assert.equal(changeTaskStatus.rejected.match(skippedWrite) && skippedWrite.meta.condition, true);
    assert.equal(fetchTasks.rejected.match(skippedLoad) && skippedLoad.meta.condition, true);
    assert.equal(store.getState().tasks.mutation.status, 'loading');
    await pending.unwrap();
    assert.equal(store.getState().tasks.items.find((task) => task.id === 't3')?.status, 'done');
    assert.equal(store.getState().tasks.items.find((task) => task.id === 't4')?.status, 'todo');
  });

  it('does not allow duplicate initial requests to override a pending request', async () => {
    const store = newStore();
    const first = store.dispatch(fetchProjects());
    const second = await store.dispatch(fetchProjects());
    assert.equal(fetchProjects.rejected.match(second) && second.meta.condition, true);
    assert.equal(store.getState().projects.load.status, 'loading');
    await first.unwrap();
    assert.equal(store.getState().projects.items.length, 3);
  });

  it('records write errors without changing the existing task list', async () => {
    const store = await loadedStore();
    const before = store.getState().tasks.items;
    const result = await store.dispatch(addTask({ title: 'Missing project', projectId: 'missing' }));
    assert.equal(addTask.rejected.match(result), true);
    assert.equal(store.getState().tasks.mutation.status, 'failed');
    assert.deepEqual(store.getState().tasks.items, before);
    const recovered = await store.dispatch(addTask({ title: 'Valid task', projectId: 'p1' }));
    assert.equal(addTask.fulfilled.match(recovered), true);
    assert.equal(store.getState().tasks.mutation.status, 'succeeded');
  });
});
