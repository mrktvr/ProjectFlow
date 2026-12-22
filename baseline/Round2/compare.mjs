import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const stages=['measurements/baseline','measurements/memo','measurements/window','measurements/optimized'];
const med=values=>values.toSorted((a,b)=>a-b)[1];
const pct=(a,b)=>a===0?'':((a-b)/a*100).toFixed(2);
const rows=[['step','metric','before','memo','window','optimized','memo_vs_before_pct','window_vs_memo_pct','lazy_vs_window_pct','overall_pct']];
const suite=stages.map(stage=>{
  const runs=[1,2,3].map(i=>read(stage+'/run-'+i+'.json'));
  const ms=read(stage+'/medians.json');
  assert.equal(ms.length,6);
  for(const [i,m] of ms.entries()){
    for(const run of runs)assert.equal(run.samples[i].step,m.step);
    for(const key of Object.keys(m).filter(k=>k!=='step')){
      assert.equal(m[key],med(runs.map(run=>run.samples[i][key])));
    }
  }
  return ms;
});
for(const [i,s] of suite[0].entries()){
  for(const key of Object.keys(s).filter(k=>k!=='step')){
    const [a,b,c,d]=suite.map(arr=>arr[i][key]);
    rows.push([s.step,key,a,b,c,d,pct(a,b),pct(b,c),pct(c,d),pct(a,d)]);
  }
}
writeFileSync('measurements/comparison.csv',rows.map(row=>row.join(',')).join('\n'));
console.table(rows.filter(row=>row[1]==='elapsed'));
