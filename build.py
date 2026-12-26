"""Bundle only recorded, public demonstration data. No private run directories."""
import json
from pathlib import Path
from score import read,ROOT
def txt(p):return (ROOT/p).read_text(encoding='utf-8')
def assemble():
    obj={'key':{**read('data/key.json'),**read('data/fresh-key.json')},'hw':read('evidence/hardware.json'),
         'vcd':[txt(f'evidence/m{i}.vcd') for i in range(8)],'integration':read('integration/traffic.json'),
         'sv':txt('rtl/slot.v')+'\n'+txt('rtl/witness.sv')}
    for d in ('fresh','evidence'):
        obj[d]={k:read(f'{d}/{k}.json') for k in ('receipt','runtime','metrics')}
        obj[d].update(rows=read(d+'/decisions.json'),csv=txt(d+'/checks.csv'))
    for d in ('fresh','evidence'):
        obj[d]['trace']=[x for x in read(d+'/trace.json') if x['id'] in ('N45','N55','H18')]
    obj['order']={}
    scores=read('order/report.json')
    for group,base,key in [('additional','fresh','fresh'),('test','order/base','revision')]:
        path='order/'+group
        names={r['id']:r['note'] for r in read(base+'/decisions.json')}
        labels=read('data/'+key+'-key.json')
        raw={r['id']:r['views'] for r in read(path+'/views.json')}
        proposed=read(path+'/suggestions.json')
        items=[]
        for row in proposed:
            i=row['id']
            items.append(dict(id=i,note=names[i],scope=row['scope'],gold=labels[i]['label'],
                              raw=[v['raw'] for v in raw[i]],score=row['score'],why=row['why'],
                              before=row['base'],after=row['choice'],ms=row['ms']))
        obj['order'][group]={'items':items,'summary':scores[group]}
    js='\n'.join(txt(f'guide/{p}.js') for p in ('bench','trials','audit','inspect','record','order','index'))
    encoded=json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    return txt('guide/layout.html').replace('/*STYLE*/',txt('guide/layout.css')).replace('/*DATA*/',encoded).replace('/*JS*/',js)
if __name__=='__main__':
    (ROOT/'index.html').write_text(assemble(),encoding='utf-8',newline='\n')
