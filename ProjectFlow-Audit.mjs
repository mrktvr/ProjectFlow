// Run from the ProjectFlow v4 repository root with Node 24.
import { existsSync, readFileSync, writeFileSync, mkdirSync, cpSync, mkdtempSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
const root=resolve(import.meta.dirname);
const base=join(root,'baseline');
const json=f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const lock='package-lock.json',pkg='package.json';
assert.ok(Number(process.versions.node.split('.')[0])>=24,'Use Node 24 or newer');
for(const key of ['optimized','baseline/Round2']){
 for(const file of [pkg,lock]) assert.equal(sha(join(root,key,file)),sha(join(base,file)),key+' differs from baseline');
}
assert.equal(sha(join(base,lock)),'7613b5ff15466e97a26fcb877d2c434bacbf89a0837494647e81538b70915301');
assert.equal(sha(join(base,'lab',lock)),'ac37e55bcca45596107e62d35ae4f6818cfc5f25896dbc475403104886194201');
const out=mkdtempSync(join(dirname(root),'ProjectFlow-QA-'));
const report={node:process.version,platform:process.platform,date:new Date().toISOString(),audits:{},checks:{},versions:{},errors:[]};
const save=()=>writeFileSync(join(out,'audit-summary.json'),JSON.stringify(report,null,2));
const portable=s=>s.replaceAll(out,'<QA>').replaceAll(base,'<baseline>');
console.log('Output:',out);
const dirs={};
for(const k of ['baseline','optimized','lab']){
 const dir=dirs[k]=join(out,k);
 mkdirSync(dir);
 const app=k==='lab'?join(base,'lab'):join(root,k);
 for(const file of [pkg,lock])cpSync(join(app,file),join(dir,file));
 if(k!=='lab'){
  for(const f of ['index.html','tsconfig.json','vite.config.ts'])cpSync(join(app,f),join(dir,f));
  cpSync(join(app,'src'),join(dir,'src'),{recursive:true});
  for(const f of ['store.test.ts','node-test.d.ts','offline-check.cjs','resolve.cjs'])cpSync(join(app,'tests',f),join(dir,'tests',f));
 }
}
const win=process.platform==='win32';
function npm(k,tag,args,asJson=false){
 // Only fixed command tokens are accepted. Directory paths are supplied via cwd.
 assert.ok(args.every(arg=>arg==='test:offline'||/^[\w.@=\/-]+$/.test(arg)),tag+' rejected an npm argument');
 console.log(tag);
 const r=spawnSync(win?'cmd.exe':'npm',win?['/d','/c','npm.cmd',...args]:args,
  {cwd:dirs[k],encoding:'utf8',timeout:300000,maxBuffer:32*1024*1024,windowsHide:true});
 const data=r.stdout||'';
 writeFileSync(join(out,tag+'.log'),portable(data+'\n'+(r.stderr||'')+'\n'+(r.error?.message||'')));
 if(asJson){
  let a; try { a=JSON.parse(data); } catch {throw Error(tag+' returned no audit JSON. Check registry connectivity.');}
  if(![0,1].includes(r.status)||!a.metadata?.vulnerabilities||!a.vulnerabilities||a.error)throw Error(tag+' unavailable. See local log.');
  const counts=a.metadata.vulnerabilities;
  const issues=Object.values(a.vulnerabilities).map(v=>({name:v.name,severity:v.severity,direct:v.isDirect,range:v.range,fix:v.fixAvailable,
   via:v.via.map(z=>typeof z==='string'?z:{title:z.title,url:z.url,severity:z.severity,range:z.range})}));
  report.audits[tag]={counts,issues};save();console.log(counts);return counts;
 }
 report.checks[tag]=r.status===0?'PASS':'FAILED';save();
 if(r.status!==0)throw Error(tag+' failed. See local log.');
}
function audit(k,tag,prod=false){
 return npm(k,tag,['audit','--json','--package-lock-only','--ignore-scripts','--fetch-retries=1',...(prod?['--omit=dev']:[])],true);
}
function guarded(fn){try{return fn()}catch(e){console.error(e.message);report.errors.push(e.message.split('\n')[0].slice(0,130));save();return null}}
function note(k,phase){
 const pkgs=json(join(dirs[k],lock)).packages;
 const top=Object.keys({...pkgs[''].dependencies,...pkgs[''].devDependencies});
 report.versions[phase+'-'+k]={sha256:sha(join(dirs[k],lock)),direct:Object.fromEntries(top.map(n=>[n,pkgs['node_modules/'+n]?.version])),deprecated:Object.entries(pkgs).filter(([,v])=>v.deprecated).map(([p,v])=>[p,v.version,v.deprecated])};
 save();
}
for(const k of ['baseline','optimized','lab'])note(k,'candidate');
if(process.argv.includes('--check')){console.log('Verified active locks and staging only.');process.exit(0)}
function testApp(k){
  npm(k,'domain-'+k,['run','test:offline']);
  npm(k,'test-'+k,['test']);
  npm(k,'build-'+k,['run','build']);
}
if(process.argv.includes('--offline-tests')){
 report.mode='offline application tests only';
 for(const k of ['baseline','optimized'])guarded(()=>{
  npm(k,'install-'+k,['ci','--offline','--ignore-scripts','--no-audit','--no-fund']);
  testApp(k);
 });
 save();
 console.log('Offline tests only. No new audit. Summary:',join(out,'audit-summary.json'));
 process.exit(report.errors.length?1:0);
}
const configCheck=spawnSync(win?'cmd.exe':'npm',win?['/d','/c','npm.cmd','config','get','offline']:['config','get','offline'],{cwd:dirs.baseline,encoding:'utf8'});
assert.ok(configCheck.status===0 && configCheck.stdout.trim()==='false','Online npm is required. No audit was accepted.');
const ci=['ci','--ignore-scripts','--no-audit','--no-fund'];
guarded(()=>{
 const count=audit('baseline','app-candidate');
 const runtime=audit('baseline','runtime-candidate',true);
 if(count.total||runtime.total)throw Error('Unresolved findings in candidate. Build skipped.');
 for(const k of ['baseline','optimized'])guarded(()=>{
  npm(k,'install-'+k,ci);
  testApp(k);
 });
});
guarded(()=>{
 const count=audit('lab','lab-candidate');
 if(count.total)throw Error('Unresolved lab findings. Install skipped.');
 npm('lab','install-lab',ci);
 const check=spawnSync(process.execPath,['--input-type=module','-e',"await import('playwright-core'); await import('lighthouse')"],{cwd:dirs.lab,encoding:'utf8',timeout:30000});
 report.checks.labImports=check.status===0?'PASS':'FAILED';
 if(check.status!==0)throw Error('Lab import check failed');
});
save();
console.log('Share only:',join(out,'audit-summary.json'));
console.log('Staging only. The original sources, dependencies and results were preserved.');
if(report.errors.length||Object.entries(report.audits).some(([k,v])=>k.endsWith('candidate')&&v.counts.total))process.exitCode=1;
