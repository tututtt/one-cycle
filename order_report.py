"""Recompute three sets of decisions using standard Python before displaying results."""
import json,math,hashlib
from pathlib import Path
from score import read,stats,ROOT
from lab import need

def hash_of(p):
    return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()

def study(group):
    test=group=='test'
    base='order/base' if test else 'fresh'
    path='order/'+group
    inputs='data/revision' if test else 'data/fresh'
    original=read(base+'/decisions.json')
    receipts=read(base+'/receipt.json')
    keys=read(inputs+'-key.json')
    predictions=read(path+'/suggestions.json')
    raw=read(path+'/views.json')
    trace=read(base+'/trace.json')
    meta=read(path+'/run.json')
    coeff=read('order/coefficients.json')
    for f in receipts['inputs']+receipts['outputs']:
        need(hash_of(base+'/'+f['name'])==f['sha256'],'base receipt changed')
    for src,k in [(inputs+'.json','notes'),('compare.mjs','runner'),('pair-questions.mjs','questions'),('route.mjs','router')]:
        need(hash_of(src)==meta[k+'_sha256'],'upstream checksum changed '+src)
    need(len(trace)==5*len(keys) and len(raw)==len(original)==len(predictions)==len(keys),'sample count')
    lead={'empty':('FLOW','PIPE'),'clear':('DRAIN','KILL'),'full':('SWAP','WAIT')}
    queries=flips=0
    for a,r,t in zip(original,raw,predictions,strict=True):
        need(a['id']==r['id']==t['id'] and a['choice']==t['base'],'wrong note join')
        view=r['views']
        if r['family']=='other':
            need(view==[] and t['choice']=='ASK','unsupported scope')
            continue
        need([(x['lang'],x['swapped']) for x in view]==[('en',False),('en',True),('zh',False),('zh',True)],'order incomplete')
        need(t['ms']==a['ms']+sum(x['ms'] for x in view),'duration mismatch')
        queries+=2
        flips+=sum(view[k]['raw']==view[k+1]['raw'] for k in [0,2])
        if any(x['logA'] is None or x['logB'] is None for x in view):
            need(t['choice']=='ASK','a missing token must defer')
            continue
        u,v=lead[r['family']]
        margins=[x['logA']-x['logB'] for x in view]
        vec=[(margins[0]-margins[1])/2,(margins[2]-margins[3])/2,(a['votes'].count(u)-a['votes'].count(v))/5]
        need(all(abs(x-y)<1e-8 for x,y in zip(t['x'],vec,strict=True)),'features')
        params=coeff['fits'][r['family']]
        val=params['offset']+sum((x-m)*w/s for x,m,w,s in zip(vec,params['mu'],params['weights'],params['sd'],strict=True))
        if t['why']=='scope':
            need(t['choice']=='ASK' and a['why']=='scope','scope')
            continue
        need(abs(val-t['score'])<1e-8,'inconsistent score')
        rule='ASK' if abs(val)<coeff['threshold'] or t['why']=='pin veto' else u if val>0 else v
        need(t['choice']==rule and (t['check'] is None if rule=='ASK' else t['check']['rule']==rule),'output rule mismatch')
    direct=[dict(id=i['id'],choice=i['label'],ms=i['ms']) for i in trace if i['reading']=='direct']
    return dict(direct=stats(direct,keys),before=stats(original,keys),after=stats(predictions,keys),
                language_pairs=queries,meaning_switched=flips,
                improved=sum(r['base']!=keys[r['id']]['label']==r['choice'] for r in predictions),
                regressed=sum(r['base']==keys[r['id']]['label']!=r['choice'] for r in predictions))
def render():
    return {k:study(k) for k in ('additional','test')}
if __name__=='__main__':
    results=render()
    (ROOT/'order/report.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf8',newline='\n')
    for k,v in results.items():print(k,json.dumps(v))
