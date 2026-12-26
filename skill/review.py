"""A custom SparkACEHarness structured operation, with no scoring key."""
import csv, json
from pathlib import Path

RULES = ('FLOW','PIPE','SWAP','WAIT','KILL','DRAIN')

def require(valid, message):
    if not valid:
        raise ValueError(message)

def validate(hw):
    caps=hw['captures']
    require(len(caps)==8,'missing mode')
    for mode,cap in enumerate(caps):
        require(cap['mode']==mode and len(cap['rows'])==13,'incomplete capture')
        require([t['rule'] for t in cap['tests']]==list(RULES),'incomplete checks')
        for k,t in enumerate(cap['tests']):
            row=cap['rows'][(1,6,11)[k//2]]
            pin='in_ready' if k//2==1 else 'out_valid'
            want=int(t['rule'] in ('FLOW','SWAP','DRAIN'))
            expect_sample=(0,1,1)[k//2],(1,1,0)[k//2],(0,0,1)[k//2]
            require((row['full'],row['in_valid'],row['flush'])==expect_sample and
                    row['out_ready']==1 and not row['reset'],'wrong stimulus')
            require(row[pin] in (0,1), 'X/Z on the measured pin')
            require(t['at']==row['t']==(15,65,115)[k//2] and t['pin']==pin and
                    t['observed']==row[pin]==((mode>>(k//2))&1) and
                    t['expected']==want and t['passed']==(want==row[pin]),'pin or witness disagreement')
    proofs=hw['proofs']
    require([(r['mode'],r['fault'],r['proved']) for r in proofs]==
            [(i,0,True) for i in range(8)] + [(2,i,False) for i in (1,2,3)],'proof or mutation failure')
    return caps

def review(packet,csv_path,decisions_path):
    caps=validate(packet['hardware'])
    rows=packet['notes']
    require(bool(rows) and len({r['id'] for r in rows})==len(rows),'empty or duplicate notes')
    proposed=[]
    table=[['note_id','disposition','proposed_rule','mode','edge_ns','pin',
            'expected','observed','comparison','other_mode','other_observed']]
    held=0
    for row in rows:
        rule=row['choice']
        require(len(row['votes'])==5 and rule in (*RULES,'ASK'),'unrecognized reading')
        if rule=='ASK':
            held+=1
            proposed.append({**row,'test':None})
            table.append([row['id'],'review','','','','','','','','',''])
            continue
        require(row['votes'][1:].count(rule)>=3,'insufficient local model agreement')
        k=RULES.index(rule)
        other=1<<(k//2)
        a,b=caps[0]['tests'][k],caps[other]['tests'][k]
        require(a['passed']!=b['passed'],'probe did not distinguish the two modes')
        proposed.append({**row,'test':dict(a,other_mode=other,other_observed=b['observed'])})
        table.append([row['id'],'candidate',rule,0,a['at'],a['pin'],a['expected'],a['observed'],
                      'match' if a['passed'] else 'mismatch',other,b['observed']])
    Path(decisions_path).write_text(json.dumps(proposed,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
    with open(csv_path,'w',encoding='utf-8',newline='') as fp:csv.writer(fp,lineterminator='\n').writerows(table)
    return dict(count=len(rows),held=held,compared=len(rows)-held)
