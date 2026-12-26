"""Offline audit of the published evidence. Standard Python, no model or npm required."""
from pathlib import Path
from hashlib import sha256
import json,csv,io
from copy import deepcopy
from lab import parse_vcd,need,ROOT
from score import read,score
from skill.review import validate
from build import assemble

def digest(p):
    return sha256((ROOT/p).read_bytes()).hexdigest()

def check():
    hw=read('evidence/hardware.json')
    caps=validate(hw)
    for name,h in hw['facts']['sources'].items():
        need(digest('rtl/'+name)==h, 'stale design or test code '+name)
    for i,c in enumerate(caps):
        f=ROOT/f'evidence/m{i}.vcd'
        need(digest(f)==c['vcd_sha256'], 'capture checksum')
        need(parse_vcd(f)==c['rows'], 'capture does not reproduce recorded samples')
        need(sum(t['passed'] for t in c['tests'])==3, 'mode does not distinguish six rules')
    changes=[lambda h:h['captures'][0]['rows'][6].update(in_ready='x'),
             lambda h:h['captures'][1]['tests'].pop(),
             lambda h:h['captures'][2]['rows'][6].update(flush=1),
             lambda h:h['proofs'].pop(),
             lambda h:h['captures'][3]['tests'][0].update(passed=False)]
    for change in changes:
        copy=deepcopy(hw)
        change(copy)
        try:validate(copy)
        except ValueError:continue
        raise ValueError('tamper control failed')
    print('RTL: 8 modes x 13 edges + 48 checks. 5 corrupted packets rejected.')
    for d,name,n in [('fresh','fresh',48),('evidence','notes',72)]:
        snap=read(f'{d}/runtime.json')
        for file,field in [(f'data/{name}.json','notes'),('reader.mjs','runner'),('route.mjs','route'),('data/readings.json','readings')]:
            need(digest(file)==snap[field+'_sha256'],'reader provenance '+file)
        rc=read(f'{d}/receipt.json')
        for item in rc['inputs']+rc['outputs']:
            need(digest(d+'/'+item['name'])==item['sha256'],'receipt checksum')
        for item in rc['executor'][:2]:
            need(digest('skill/'+item['name'])==item['sha256'],'skill mismatch')
        inp=read(f'data/{name}.json')
        tr=read(f'{d}/trace.json')
        data=read(f'{d}/packet.json')
        answers=read(f'{d}/decisions.json')
        grid=list(csv.DictReader(io.StringIO((ROOT/d/'checks.csv').read_text(encoding='utf8'))))
        need(hw==data['hardware'] and n==len(inp)==len(data['notes'])==len(answers)==len(grid)==rc['rows'],'length or input changed')
        need(len(tr)==5*n and len({(r['id'],r['reading']) for r in tr})==5*n,'trace coverage')
        need(rc['injection']['recoveredSameCSV'] and rc['held']==sum(r['choice']=='ASK' for r in answers),'delivery count')
        for row,pkt,answer,cell in zip(inp,data['notes'],answers,grid,strict=True):
            frame=[r for r in tr if r['id']==row['id']]
            need(len(frame)==5 and [r['raw'] for r in frame]==pkt['raw'],'response transcription')
            need([r['label'] for r in frame]==pkt['votes'] and row['note']==pkt['note'],'decision inputs')
            need(pkt=={k:v for k,v in answer.items() if k!='test'} and pkt['id']==row['id']==cell['note_id'],'id join')
            if answer['choice']=='ASK':
                need(cell['disposition']=='review' and answer['test'] is None and not cell['expected'],'held row was executed')
                continue
            t=answer['test']
            need(t['rule']==cell['proposed_rule']==answer['choice'] and t['pin']==cell['pin'],'rule mapping')
            need(str(t['expected'])==cell['expected'] and str(t['observed'])==cell['observed'] and
                 str(t['at'])==cell['edge_ns'] and (cell['comparison']=='match')==t['passed'],'CSV verdict')
        key='data/key.json' if d=='evidence' else 'data/fresh-key.json'
        need(score(d,key)==read(f'{d}/metrics.json'),'score mismatch')
        print(d,'verified',len(tr),'replies and',n,'decisions')
    for item in read('integration/traffic.json')['rows']:
        need(len(item['cycles'])==256 and item['cycles'][255]==[8,16,9][item['reg']],'traffic schedule')
        for pattern,trace in item['traces'].items():
            need(len(trace)==item['cycles'][int(pattern)],'length of burst')
            need([v[6] for v in trace if v[3] and v[4]]==list(range(0xA1,0xA9)),'byte sequence')
    from order_report import render
    need(render()==read('order/report.json'),'order results changed')
    print('Checked the order experiment against its receipts, paired scores and grading keys.')
    need(assemble()==(ROOT/'index.html').read_text(encoding='utf8'),'viewer stale')
    print('Traffic records and offline viewer agree. Run lab.py and integration/run.py to repeat the hardware checks.')
if __name__=='__main__':
    check()
