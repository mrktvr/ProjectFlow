import {resolve,join} from 'node:path';
import {spawnSync,spawn} from 'node:child_process';
import {readFileSync,writeFileSync,cpSync,mkdirSync,existsSync,mkdtempSync} from 'node:fs';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
const root=process.cwd(), kit=import.meta.dirname;
const out=join(kit,'measurements');
const read=p=>readFileSync(p,'utf8');
const write=(p,data)=>writeFileSync(p,data);
const bin=p=>resolve(root,'node_modules',p);
const vite=bin('vite/bin/vite.js');
const url='http://127.0.0.1:4173/';
const check=process.argv.includes('--check');
const env={...process.env,PF_ROOT:root};
function run(cwd, ...args){
  const r=spawnSync(process.execPath,args,{cwd,env,stdio:'inherit'});
  if(r.status!==0) throw Error('Failed: '+args.join(' '));
}
function prepare(name,profile){
  const dir=mkdtempSync(join(kit,'.work-'));
  for(const file of ['tsconfig.json','package.json','vite.config.ts','index.html']) cpSync(join(kit,file),join(dir,file));
  cpSync(join(kit,name),join(dir,'src'),{recursive:true});
  for(const test of ['offline-check.cjs','resolve.cjs','node-test.d.ts','store.test.ts']) cpSync(join(kit,'..','tests',test),join(dir,'tests',test));
  if(profile){
    const entry=join(dir,'src/main.tsx'), list=join(dir,'src/features/tasks/components/TaskList.tsx');
    write(entry,read(entry).replace('react-dom/client','react-dom/profiling')
      .replace('import { StrictMode }','import { StrictMode, Profiler }')
      .replace('const root =',`window.pfCommits=[];
window.pfRows=0;
const root =`)
      .replace('<App />',`<Profiler id="App" onRender={(id,phase,actualDuration,baseDuration,startTime,commitTime)=>{
        window.pfCommits.push({id,phase,actualDuration,baseDuration,startTime,commitTime,rowEvaluations:window.pfRows});
        window.pfRows=0;
      }}><App /></Profiler>`));
    write(list,read(list).replace('const projectNames = new Map', 'window.pfRows += tasks.length; const projectNames = new Map')
      .replace('return <tr aria-rowindex=', 'window.pfRows++; return <tr aria-rowindex='));
  }
  return dir;
}
async function measure(name,profile=false){
  const label=profile?name+'-profile':name;
  const target=join(out,label);
  if(existsSync(join(target,'complete.txt'))) return;
  const dir=prepare(name,profile);
  console.log('Stage',label);
  if(!profile){
    run(dir,'tests/offline-check.cjs');
    run(dir,bin('typescript/bin/tsc'),'--noEmit');
    run(dir,'--require','./tests/resolve.cjs','--test','tests/store.test.ts');
  }
  run(dir,vite,'build');
  const server=spawn(process.execPath,[vite,'preview','--host','127.0.0.1','--port','4173','--strictPort'],{cwd:dir,stdio:'inherit'});
  try {
    for(let i=0;i<50;i++){
      await delay(200);
      if(server.exitCode!==null) throw Error('Preview failed. Check port 4173.');
      if(await fetch(url).then(r=>r.ok).catch(()=>false)) break;
      if(i===49) throw Error('No preview');
    }
    run(dir,join(kit,'record.mjs'),target,profile?'profile':'production');
    if(name==='optimized' && !profile){
      for(let i=1;i<=3;i++){
        run(dir,join(root,'lab/node_modules/lighthouse/cli/index.js'),url,'--preset=desktop','--only-categories=performance',
          '--output=html','--output=json','--output-path='+join(target,'lh-'+i),'--chrome-flags=--headless','--no-enable-error-reporting');
      }
    }
    write(join(target,'complete.txt'),label);
  } finally {
    if(server.exitCode===null){ const wait=once(server,'exit');server.kill();await wait; }
  }
}
run(kit,'tests/window.mjs');
if(check){
  for(const stage of ['baseline','memo','window','optimized']){
    const dir=prepare(stage,false);
    run(dir,'tests/offline-check.cjs');
    assert.equal(read(join(dir,'src/shared/api/seed.ts')),read(join(kit,'baseline/shared/api/seed.ts')));
    if(['baseline','optimized'].includes(stage)){
      const profile=prepare(stage,true);
      assert.match(read(join(profile,'src/main.tsx')),/react-dom\/profiling/);
      assert.match(read(join(profile,'src/features/tasks/components/TaskList.tsx')),/window.pfRows/);
    }
  }
} else {
  if(existsSync(out)) throw Error('Archive and move the previous measurements folder first.');
  for(const [source,ref] of [['package-lock.json','package-lock.json'],['lab/package-lock.json','../results/lab-lock.json'],['package-lock.json','../results/package-lock.json']]){
    assert.deepEqual(JSON.parse(read(join(root,source))),JSON.parse(read(join(kit,ref))),'Lockfile mismatch '+source);
  }
  mkdirSync(join(out,'baseline'),{recursive:true});
  const fresh=join(root,'results');
  for(const name of ['run-1.json','run-2.json','run-3.json','medians.json']) {
    cpSync(join(fresh,name),join(out,'baseline',name));
  }
  if(!existsSync(vite))throw Error('Start in the original baseline folder with dependencies installed');
  mkdirSync(out,{recursive:true});
  for(const name of ['memo','window','optimized']) await measure(name);
  run(kit,'compare.mjs');
  for(const name of ['baseline','optimized']) await measure(name,true);
  console.log('Completed. Keep measurements private.');
}
