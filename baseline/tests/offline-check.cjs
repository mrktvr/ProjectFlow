const assert = require('node:assert/strict');
const { test } = require('node:test');
require('./resolve.cjs');
const { createMockApi } = require('../src/shared/api/mockApi.ts');
const { calculateAnalytics } = require('../src/features/analytics/model/calculateAnalytics.ts');
const api = () => createMockApi({ delayMs: 0 });

test('seed data and analytics are consistent', async () => {
  const service = api();
  const result = calculateAnalytics(await service.listProjects(), await service.listTasks());
  assert.equal(result.projectCount, 3);
  assert.equal(result.taskCount, 10000);
  assert.deepEqual(result.counts, { todo: 3334, in_progress: 3332, done: 3334 });
  assert.equal(result.completion, 33);
  assert.deepEqual(result.progress.map((item) => item.percent), [33, 33, 33]);
});

test('create project and task, then complete task; results persist in the same API instance', async () => {
  const service = api();
  const project = await service.createProject({ name: '  A1 Demo  ', description: ' New project ' });
  assert.equal(project.name, 'A1 Demo');
  assert.equal(project.description, 'New project');
  const task = await service.createTask({ title: '  Prepare demo ', projectId: project.id });
  assert.equal(task.status, 'todo');
  assert.equal(task.title, 'Prepare demo');
  const updated = await service.updateTaskStatus({ id: task.id, status: 'done' });
  assert.equal(updated.status, 'done');
  const result = calculateAnalytics(await service.listProjects(), await service.listTasks());
  assert.equal(result.projectCount, 4);
  assert.equal(result.taskCount, 10001);
  assert.equal(result.counts.done, 3335);
  assert.equal(result.completion, 33);
  assert.equal(result.progress.find((p) => p.id === project.id).percent, 100);
});

test('controlled read failures reject and a normal retry recovers', async () => {
  const service = api();
  await assert.rejects(service.listProjects({ simulateError: true }), /Simulated API failure/);
  await assert.rejects(service.listTasks({ simulateError: true }), /Simulated API failure/);
  assert.equal((await service.listProjects()).length, 3);
  assert.equal((await service.listTasks()).length, 10000);
});

test('blank and duplicate project names and oversized descriptions are rejected', async () => {
  const service = api();
  await assert.rejects(service.createProject({ name: ' ', description: '' }), /1–80/);
  await assert.rejects(service.createProject({ name: 'website REDESIGN', description: '' }), /already exists/);
  await assert.rejects(service.createProject({ name: 'x'.repeat(81), description: '' }), /1–80/);
  await assert.rejects(service.createProject({ name: 'Valid', description: 'x'.repeat(241) }), /240/);
  assert.equal((await service.listProjects()).length, 3);
});

test('invalid task and project references do not mutate stored records', async () => {
  const service = api();
  await assert.rejects(service.createTask({ title: 'Invalid', projectId: 'missing' }), /existing project/);
  await assert.rejects(service.createTask({ title: ' ', projectId: 'p1' }), /1–80/);
  await assert.rejects(service.updateTaskStatus({ id: 'missing', status: 'done' }), /not found/);
  await assert.rejects(service.updateTaskStatus({ id: 't1', status: 'bad' }), /Invalid task status/);
  assert.equal((await service.listTasks()).length, 10000);
  assert.equal((await service.listTasks()).find((task) => task.id === 't1').status, 'done');
});

test('returned entities are isolated from the mock database', async () => {
  const service = api();
  const projects = await service.listProjects();
  projects[0].name = 'Changed externally';
  const tasks = await service.listTasks();
  tasks[0].status = 'todo';
  const created = await service.createProject({ name: 'Isolated', description: '' });
  created.name = 'External edit';
  assert.equal((await service.listProjects())[0].name, 'Website redesign');
  assert.equal((await service.listProjects()).at(-1).name, 'Isolated');
  assert.equal((await service.listTasks())[0].status, 'done');
});

test('analytics handles empty dataset and projects without tasks', () => {
  const empty = calculateAnalytics([], []);
  assert.equal(empty.completion, 0);
  assert.equal(empty.taskCount, 0);
  const result = calculateAnalytics([{ id: 'empty', name: 'Empty', description: '' }], []);
  assert.deepEqual(result.progress[0], { id: 'empty', name: 'Empty', total: 0, done: 0, percent: 0 });
});

test('independent API instances start from the original seed', async () => {
  const service = api();
  await service.createProject({ name: 'Only in this session', description: '' });
  assert.equal((await service.listProjects()).length, 4);
  assert.equal((await api().listProjects()).length, 3);
});

test('IDs, project distribution, reset and changes at both ends', async () => {
  const service = api();
  const projects = await service.listProjects();
  const tasks = await service.listTasks();
  assert.deepEqual(tasks, await api().listTasks());
  assert.ok(tasks.every((t,i) => t.id === 't' + (i+1)));
  assert.deepEqual(projects.map(p => tasks.filter(t => t.projectId === p.id).length), [3335,3333,3332]);
  for (const id of ['t4','t10000']) {
    assert.equal(tasks.find(t => t.id === id).status, 'todo');
    await service.updateTaskStatus({id, status:'done'});
  }
  assert.equal(calculateAnalytics(projects,await service.listTasks()).counts.done,3336);
  assert.equal((await service.createTask({title:'Next',projectId:'p2'})).id,'t10001');
});
