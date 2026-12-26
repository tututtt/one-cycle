"""Scorer is run after handoff. Its key is never supplied to the model or the skill."""
from pathlib import Path
import json,math,statistics
ROOT=Path(__file__).resolve().parent
def read(p):return json.loads((ROOT/p).read_text(encoding='utf-8'))
def stats(rows,key):
    if {r['id'] for r in rows}!=set(key) or len(rows)!=len(key):raise ValueError('Mismatched grading key')
    pairs={}
    good=held=bad=refused=0
    errors=[]
    for r in rows:
        item=key[r['id']]
        ok=r['choice']==item['label']
        if item['pair']:pairs.setdefault(item['pair'],[]).append(ok)
        good+=ok
        held+=r['choice']=='ASK'
        refused+=r['choice']==item['label']=='ASK'
        if not ok and r['choice']!='ASK':errors.append(r['id'])
    if not all(len(x)==2 for x in pairs.values()):raise ValueError('Broken pair')
    ms=sorted(r['ms'] for r in rows)
    return dict(n=len(rows),exact=good,reviews=held,correct_holds=refused,decided=len(rows)-held,
                errors=errors,good_pairs=sum(all(x) for x in pairs.values()),pairs=len(pairs),
                median_ms=statistics.median(ms),p95_ms=ms[math.ceil(len(ms)*.95)-1])
def score(data='evidence',key='data/key.json'):
    labels=read(key)
    x=read(data+'/decisions.json')
    trace=read(data+'/trace.json')
    base=[{'id':i['id'],'choice':i['label'],'ms':i['ms']} for i in trace if i['reading']=='direct']
    out=dict(direct=stats(base,labels),review=stats(x,labels))
    if data=='evidence':
        p=read('pilot/trace.json')
        pilot=[]
        for row in x:
            votes=[i for i in p if i['id']==row['id']]
            concrete=[i['label'] for i in votes if i['label'] not in ('ASK','INVALID')]
            # Use frozen original policy, including its own scope checks.
            pilot.append(dict(id=row['id'],choice=row['pilot'],ms=sum(i['ms'] for i in votes)))
        out['pilot']=stats(pilot,labels)
    return out
if __name__=='__main__':
    for d,k in [('evidence','data/key.json'),('fresh','data/fresh-key.json')]:
        if not (ROOT/d/'decisions.json').exists():continue
        out=score(d,k)
        (ROOT/d/'metrics.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf-8',newline='\n')
        print(d, json.dumps(out))

