"""Check all stage medians and reduction columns from the recorded samples."""
import csv,json,statistics
from pathlib import Path
root=Path(__file__).resolve().parent/'evidence'
stages=[]
for stage in ['baseline','memo','window','optimized']:
    folder=root/'production'/stage
    runs=[json.loads((folder/f'run-{i}.json').read_text()) for i in range(1,4)]
    values={}
    for i,m in enumerate(json.loads((folder/'medians.json').read_text())):
        for key in m:
            if key=='step':continue
            samples=[r['samples'][i] for r in runs]
            assert all(s['step']==m['step'] for s in samples)
            median=statistics.median(s[key] for s in samples)
            assert median==m[key]
            values[m['step'],key]=median
    stages.append(values)
rows=list(csv.reader((root/'comparison.csv').open()))[1:]
assert len(rows)==36
for row in rows:
    values=[stage[tuple(row[:2])] for stage in stages]
    assert list(map(float,row[2:6]))==values
    for (a,b),v in zip([(0,1),(1,2),(2,3),(0,3)],row[6:]):
        assert abs(float(v)-(values[a]-values[b])*100/values[a])<=.005 if values[a] else not v
print('PASS: 36 comparison rows, four stages, three trials each.')
import hashlib
repo=root.parent
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def tree(p):return {str(f.relative_to(p)):digest(f) for f in p.rglob('*') if f.is_file()}
for key in ('baseline','optimized'):
    assert tree(repo/key/'src')==tree(repo/'baseline/Round2'/key)
for key in ('baseline','optimized','baseline/Round2'):
    assert digest(repo/key/'package-lock.json')=='7613b5ff15466e97a26fcb877d2c434bacbf89a0837494647e81538b70915301'
old=json.loads((root/'measured-locks/app-lock.json').read_text())['packages']
new=json.loads((repo/'baseline/package-lock.json').read_text())['packages']
runtime=lambda d:{k:v for k,v in d.items() if k and not v.get('dev')}
assert runtime(old)==runtime(new)
assert len(runtime(new))==15
for name,pair in [('04-42',(1,2)),('06-48',(5,6))]:
    cf=next((root/'devtools').glob('*'+name+'.json'))
    commits=json.loads(cf.read_text())['dataForRoots'][0]['commitData']
    match=[commits[i-1] for i in pair]
    assert [[v['displayName'] for v in c['updaters']] for c in match]==[['TasksContainer'],['TasksContainer','AnalyticsContainer']]
    assert abs(sum(c['duration'] for c in match)-(1000.3 if name=='04-42' else 8.8))<.001
print('PASS: source equality, lock parity, runtime entries and matched React commits.')
for key in ('baseline','optimized','baseline/Round2','baseline/lab'):
    packages=json.loads((repo/key/'package-lock.json').read_text())['packages']
    assert not any(k.endswith(('/vitest','/@vitest/mocker','/tinypool')) for k in packages)
    if key!='baseline/lab':assert digest(repo/key/'package.json')==digest(repo/'baseline/package.json')
win=json.loads((root/'qa/windows-extract.json').read_text())
assert digest(repo/'baseline/lab/package-lock.json')==win['versions']['candidate-lab']['sha256']
assert win['audits']['lab-candidate']['counts']['total']==0 and win['checks']['labImports']=='PASS'
for k in ['app','runtime']:
    assert json.loads((root/'qa'/(k+'.json')).read_text())['metadata']['vulnerabilities']['total']==0
print('PASS: active manifests and recorded npm audit results. Run the Node helper for a fresh audit.')
