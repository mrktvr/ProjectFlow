import json,gzip,statistics as st,csv,pathlib as pl,zipfile,hashlib
root=pl.Path('second/measurements')
dirs=[pl.Path('results')]+[root/k for k in ['memo','window','optimized']]
data=[]
read=lambda p:json.loads(p.read_bytes())
for f in pl.Path('upload').glob('*.zip'):
 assert zipfile.ZipFile(f).testzip() is None
 print(f,hashlib.sha256(f.read_bytes()).hexdigest())
with open('traces.csv','w') as f:
 w=csv.writer(f);w.writerow(['stage','trial','step','style_ms','layout_ms','prepaint_ms','paint_ms'])
 for d in dirs:
  runs=[read(d/f'run-{i}.json') for i in range(1,4)]
  for n,r in enumerate(runs,1):
   assert r['chrome']=='159.0.8154.59' and '12500H' in r['cpu']
   trace=json.load(gzip.open(d/f'{n}.json.gz'))['traceEvents']
   har=read(d/f'{n}.har')['log']['entries']
   local=[e for e in har if e['request']['url'].startswith('http://127.0.0.1:4173/assets/') and e['request']['url'].endswith('.js')]
   if d.name=='optimized':print(n,[(e['request']['url'].split('/')[-1],round(e['time'],2)) for e in local])
   for s in r['samples']:
    key=s['step']
    a,b=[next(x for x in trace if x['name']==key+'-'+k) for k in ('start','end')]
    events=[x for x in trace if x['tid']==a['tid'] and a['ts']<=x['ts']<b['ts']]
    vals=[round(sum(x.get('dur',0) for x in events if x['name']==k)/1000,2) for k in ['UpdateLayoutTree','Layout','PrePaint','Paint']]
    w.writerow([d.name,n,key,*vals])
    if key=='tasks':print(d.name,n,vals)
    assert abs(s['end']-s['start']-s['elapsed'])<1e-4
    assert s['longTasks']==sum(s['start']<=x['startTime']<s['end'] for x in r['blocks'])
    assert (d/f'{n}-{key}.png').is_file()
  ms=read(d/'medians.json')
  for i,m in enumerate(ms):
   for k in m:
    if k!='step': assert m[k]==st.median(r['samples'][i][k] for r in runs)
  data.append({(m['step'],k):v for m in ms for k,v in m.items() if k!='step'})
for i,row in enumerate(csv.reader((root/'comparison.csv').open())):
 if not i:continue
 v=[d[tuple(row[:2])] for d in data]
 assert list(map(float,row[2:6]))==v
 for (a,b),s in zip([(0,1),(1,2),(2,3),(0,3)],row[6:]):assert abs(float(s)-(v[a]-v[b])*100/v[a])<=.005 if v[a] else not s
print(i,'rows verified')
