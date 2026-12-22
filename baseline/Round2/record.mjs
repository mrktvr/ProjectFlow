import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(resolve(process.env.PF_ROOT,'lab/package.json'))('playwright-core');
const diagnostic=process.argv[3]==='profile';
import { mkdirSync,writeFileSync,readdirSync,readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { once } from 'node:events';
import { cpus,release } from 'node:os';

const out = process.argv[2];
mkdirSync(out,{recursive:true});
const save = (name,data) => writeFileSync(out+'/'+name+'.json',JSON.stringify(data,null,2));
const assets = readdirSync('dist/assets').filter(name=>name.endsWith('.js')).map(name=>{
  const file=readFileSync('dist/assets/'+name);
  return {name,bytes:file.length,gzip:gzipSync(file).length};
});
save('build',assets);
const runs=[];
for(let trial=1;trial<=(diagnostic?1:3);trial++){
  console.log(out,trial);
  const browser=await chromium.launch({channel:'chrome',headless:false});
  try {
    const context=await browser.newContext({viewport:{width:1440,height:900},recordHar:{path:out+'/'+trial+'.har',content:'omit'}});
    const page=await context.newPage();
    const cdp=await context.newCDPSession(page);
    const trace=[];
    cdp.on('Tracing.dataCollected',event=>trace.push(...event.value));
    await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,loading,v8,disabled-by-default-devtools.timeline',transferMode:'ReportEvents'});
    await page.addInitScript(()=>{
      window.blocks=[];
      new PerformanceObserver(list=>window.blocks.push(...list.getEntries().map(e=>e.toJSON()))).observe({type:'longtask',buffered:true});
    });
    await page.goto('http://127.0.0.1:4173/',{waitUntil:'commit'});
    const samples=[];
    for(const step of ['analytics','tasks','filter','reset','status','scroll']){
      const data=await page.evaluate(async step=>{
        const q=s=>document.querySelector(s);
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const select=(el,value)=>{
          if(!el || el.disabled) throw Error('Control unavailable');
          el.value=value;
          el.dispatchEvent(new Event('change',{bubbles:true}));
        };
        const status=()=>q('[aria-label="Status of Accessibility review"]');
        const start=step==='analytics'?0:performance.now();
        performance.mark(step+'-start',{startTime:start});
        if(step==='tasks') document.querySelectorAll('nav button')[2].click();
        if(step==='filter'||step==='reset') select(q('#project-filter'),step==='filter'?'p1':'all');
        if(step==='status') select(status(),'done');
        if(step==='scroll'){
          const box=q('.table-scroll');
          if(box.scrollHeight>box.clientHeight+1) box.scrollTop=box.scrollHeight;
          else q('.task-table').scrollIntoView({block:'end'});
        }
        function ready(){
          if(step==='analytics') return q('.metric:nth-child(2) small')?.textContent==='3334 completed';
          if(step==='status') return status()?.value==='done' && !status().disabled &&
            q('.metric:nth-child(2) small')?.textContent==='3335 completed';
          if(step==='scroll'){
            const rect=q('[aria-label="Status of Work item 10000"]')?.getBoundingClientRect();
            return rect && rect.bottom>0 && rect.top<innerHeight;
          }
          return q('.task-heading p')?.textContent===(step==='filter'?'3335':'10000')+' visible tasks' && !!status();
        }
        while(!ready()){
          if(performance.now()-start>90000) throw Error('Timed out at '+step);
          await frame();
        }
        await frame(); await frame();
        const end=performance.now();
        performance.mark(step+'-end');
        const api=performance.getEntriesByType('measure').filter(e=>e.name.startsWith('api:')&&e.startTime>=start).map(e=>e.toJSON());
        const apiSpan=api.length?Math.max(...api.map(e=>e.startTime+e.duration))-Math.min(...api.map(e=>e.startTime)):0;
        const scripts=performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.js')).map(e=>({name:e.name,bytes:e.decodedBodySize,start:e.startTime}));
        return {step,start,end,elapsed:end-start,api,apiSpan,outsideApi:end-start-apiSpan,
          rows:document.querySelectorAll('.task-table tbody tr:has(select)').length,scripts,
          jsBytes:scripts.reduce((sum,e)=>sum+e.bytes,0)};
      },step);
      samples.push(data);
      if(diagnostic) data.react=await page.evaluate(()=>window.pfCommits.splice(0));
      await page.screenshot({path:out+'/'+trial+'-'+step+'.png'});
    }
    const blocks=await page.evaluate(()=>window.blocks);
    for(const s of samples) s.longTasks=blocks.filter(b=>b.startTime>=s.start && b.startTime<s.end).length;
    const done=once(cdp,'Tracing.tracingComplete');
    await cdp.send('Tracing.end');
    await done;
    writeFileSync(out+'/'+trial+'.json.gz',gzipSync(JSON.stringify({traceEvents:trace})));
    save('run-'+trial,{chrome:browser.version(),os:release(),cpu:cpus()[0].model,samples,blocks});
    runs.push(samples);
    if(diagnostic){
      assert.ok(samples[1].react.length,'Profiling build returned no commits');
    } else if(out.endsWith('optimized') && trial===1) {
      const box=page.locator('.table-scroll');
      const finalRow=page.getByLabel('Status of Work item 10000',{exact:true});
      await box.focus();
      await page.keyboard.press('Home');
      await page.getByLabel('Status of Review requirements',{exact:true}).waitFor();
      await page.keyboard.press('Tab');
      assert.ok(await page.locator('select.status-select:focus').count());
      await box.focus();
      await page.keyboard.press('End');
      await finalRow.waitFor();
      await finalRow.selectOption('done');
      await page.getByText('3336 completed',{exact:true}).waitFor();
      await page.screenshot({path:out+'/last-task.png'});
      await page.getByRole('button',{name:/Projects/}).click();
      await page.locator('h1').filter({hasText:'Projects'}).waitFor();
      const scripts=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name).filter(n=>n.endsWith('.js') && n.startsWith(location.origin)));
      await page.getByRole('button',{name:/Analytics/}).click();
      await page.getByText('3336 completed',{exact:true}).waitFor();
      await page.getByRole('button',{name:/Tasks/}).click();
      await box.focus();
      await page.keyboard.press('End');
      await finalRow.waitFor();
      assert.equal(await finalRow.inputValue(),'done');
      save('keyboard-status',{homeTab:true,end:true,confirmed:3336,persisted:true,scripts});
    }
    await context.close();
  } finally { await browser.close(); }
}
if(!diagnostic) save('medians',runs[0].map(({step},i)=>Object.fromEntries([['step',step],
  ...['elapsed','apiSpan','outsideApi','rows','longTasks','jsBytes'].map(k=>[k,runs.map(r=>r[i][k]).sort((a,b)=>a-b)[1]])])));
