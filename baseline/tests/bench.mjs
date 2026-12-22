import './resolve.cjs';
import {createHash} from 'node:crypto';
import {cpus,platform,arch} from 'node:os';
import assert from 'node:assert/strict';
const {createMockApi} = await import('../src/shared/api/mockApi.ts');
const {calculateAnalytics} = await import('../src/features/analytics/model/calculateAnalytics.ts');
const samples = [];
let fingerprint;
for (let round=1;round<=3;round++) {
  performance.clearMeasures();
  const api = createMockApi();
  const start = performance.now();
  const [projects,tasks] = await Promise.all([api.listProjects(),api.listTasks()]);
  const parallelRead = performance.now()-start;
  const hash = createHash('sha256').update(JSON.stringify(tasks)).digest('hex');
  fingerprint ??= hash;
  assert.equal(hash,fingerprint);
  const filter = () => tasks.filter(task => task.projectId === 'p1');
  const stats = () => calculateAnalytics(projects,tasks);
  function meanTime(fn) {
    for(let i=0;i<20;i++) fn();
    const begin = performance.now();
    for(let i=0;i<200;i++) fn();
    return (performance.now()-begin)/200;
  }
  const filterP1 = meanTime(filter);
  const analytics = meanTime(stats);
  assert.equal(filter().length,3335);
  assert.equal(stats().counts.done,3334);
  const updated = await api.updateTaskStatus({id:'t4',status:'done'});
  assert.equal(updated.status,'done');
  const times = Object.fromEntries(performance.getEntriesByType('measure').map(e=>[e.name,e.duration]));
  samples.push({parallelRead,filterP1,analytics,...times});
}
const median = Object.fromEntries(Object.keys(samples[0]).map(k=>[k,samples.map(s=>s[k]).sort((a,b)=>a-b)[1]]));
console.log(JSON.stringify({node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0].model,
  fingerprint,units:'ms',scope:'Node domain only. Filter and analytics are per-call means (20 warmups, 200 timed). API includes original timer.',samples,median},null,2));
