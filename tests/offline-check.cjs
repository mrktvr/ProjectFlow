// Use the pinned local compiler directly, including on Windows paths with spaces.
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');

const root = resolve(__dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'projectflow-check-'));
after(() => rmSync(dir, { recursive: true, force: true }));
const result = spawnSync(
  process.execPath,
  [
    require.resolve('typescript/bin/tsc'),
    '--strict',
    '--target',
    'ES2022',
    '--module',
    'CommonJS',
    '--moduleResolution',
    'node',
    '--skipLibCheck',
    '--rootDir',
    'src',
    '--outDir',
    dir,
    'src/shared/api/mockApi.ts',
    'src/features/analytics/model/calculateAnalytics.ts',
  ],
  { cwd: root, stdio: 'inherit' },
);
if (result.status !== 0) {
  rmSync(dir, { recursive: true, force: true });
  throw new Error('Offline TypeScript compilation failed. Run npm ci and retry.');
}
const { createMockApi } = require(join(dir, 'shared/api/mockApi.js'));
const { calculateAnalytics } = require(join(dir, 'features/analytics/model/calculateAnalytics.js'));
const api = () => createMockApi({ delayMs: 0 });

test('seed data and analytics are consistent', async () => {
  const service = api();
  const result = calculateAnalytics(await service.listProjects(), await service.listTasks());
  assert.equal(result.projectCount, 3);
  assert.equal(result.taskCount, 9);
  assert.deepEqual(result.counts, { todo: 3, in_progress: 2, done: 4 });
  assert.equal(result.completion, 44);
  assert.deepEqual(
    result.progress.map((item) => item.percent),
    [50, 33, 50],
  );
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
  assert.equal(result.taskCount, 10);
  assert.equal(result.counts.done, 5);
  assert.equal(result.completion, 50);
  assert.equal(result.progress.find((p) => p.id === project.id).percent, 100);
});

test('controlled read failures reject and a normal retry recovers', async () => {
  const service = api();
  await assert.rejects(service.listProjects({ simulateError: true }), /Simulated API failure/);
  await assert.rejects(service.listTasks({ simulateError: true }), /Simulated API failure/);
  assert.equal((await service.listProjects()).length, 3);
  assert.equal((await service.listTasks()).length, 9);
});

test('blank and duplicate project names and oversized descriptions are rejected', async () => {
  const service = api();
  await assert.rejects(service.createProject({ name: ' ', description: '' }), /1–80/);
  await assert.rejects(service.createProject({ name: 'summit WEBSITE', description: '' }), /already exists/);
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
  assert.equal((await service.listTasks()).length, 9);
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
  assert.equal((await service.listProjects())[0].name, 'Summit website');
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

test('invalid deadlines, priorities and update targets never change existing records', async () => {
  const service = api();
  const before = await service.listTasks();
  const [task] = before;
  await assert.rejects(service.updateTask({ ...task, dueDate: '2026-04-31' }), /valid due date/);
  await assert.rejects(service.updateTask({ ...task, priority: 'urgent' }), /Invalid priority/);
  await assert.rejects(service.updateTask({ ...task, id: 'missing' }), /not found/);
  await assert.rejects(service.deleteTask('missing'), /not found/);
  assert.deepEqual(await service.listTasks(), before);
});

test('a saved empty workspace stays empty on reload', async () => {
  const storage = new Map();
  const open = () =>
    createMockApi({
      delayMs: 0,
      storage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, data) => storage.set(key, data) },
    });
  const service = open();
  for (const task of await service.listTasks()) await service.deleteTask(task.id);
  for (const project of await service.listProjects()) await service.deleteProject(project.id);
  assert.deepEqual(await open().listTasks(), []);
  assert.deepEqual(await open().listProjects(), []);
});
