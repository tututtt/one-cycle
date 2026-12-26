"""Run the RTL, independently read its VCD and challenge the proof with faults."""
import argparse, csv, hashlib, io, json, os, re, shutil, subprocess, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parent
RULES = ('FLOW','PIPE','SWAP','WAIT','KILL','DRAIN')
PINS = 'reset flush in_valid in_ready out_valid out_ready in_data out_data full'.split()
def need(ok, why):
    if not ok:
        raise ValueError(why)
def run(cmd, cwd=ROOT, allow_failure=False):
    p=subprocess.run(cmd,cwd=cwd,text=True,encoding="utf-8",errors="replace",
                     capture_output=True,timeout=120)
    if not allow_failure and p.returncode:
        raise RuntimeError((p.stdout+p.stderr)[-1200:])
    return p
def normalize(bits):
    if 'x' in bits or 'z' in bits:
        return 'x'
    return int(bits,2)
def parse_vcd(path):
    # The testbench drives on the falling edge. A #time record starts a new
    # timestamp. The pre-edge state is sampled before *any* delta at that time.
    text=path.read_text(encoding='utf-8')
    need(re.search(r'\$timescale\s+1ps\s+\$end',text),'VCD must be in picoseconds')
    ids={}; values={}; rows=[]; ns=None
    for line in text.splitlines():
        line=line.strip()
        if line.startswith('$var '):
            _,_,_,ident,name,*_=line.split()
            ids[ident]=name
        elif line.startswith('#'):
            ns=int(line[1:]); pre=values.copy()
        elif ns is not None and line and line[0] in '01xz':
            key=ids[line[1:]]
            if key=='clk' and line[0]=='1' and pre.get('clk')==0:
                need(ns%1000==0,'unexpected sample grid')
                rows.append(dict(t=ns//1000,**{p:pre[p] for p in PINS}))
            values[key]=normalize(line[0])
        elif ns is not None and line and line[0]=='b':
            b,ident=line[1:].split()
            values[ids[ident]]=normalize(b)
    need(len(rows)==13 and all(x['t']==5+i*10 for i,x in enumerate(rows)),'truncated or shifted capture')
    return rows
def parse_prints(raw):
    result=[]
    for line in raw.splitlines():
        if not line.startswith('S '):continue
        _,t,*cells=line.split()
        result.append(dict(t=int(t),**{k:('x' if 'x' in v else int(v,16)) for k,v in zip(PINS,cells,strict=True)}))
    return result
def rtlprobe(mode,tmp,out):
    run(['iverilog','-g2012','-s','probe','-P',f'probe.MODE={mode}','-o',str(tmp/'run.vvp'),'rtl/slot.v','rtl/probe.sv'])
    p=run(['vvp','run.vvp'],tmp)
    vcd=tmp/'scope.vcd'
    rows=parse_vcd(vcd)
    need(rows==parse_prints(p.stdout),'VCD disagrees with the independent simulator print')
    # Remove timestamp only. Keep the tool version, timescale and value changes.
    dst=out/f'm{mode}.vcd'
    dst.write_text(re.sub(r'\$date.*?\$end\s*','',vcd.read_text(),flags=re.S),encoding='utf-8',newline='\n')
    need(parse_vcd(dst)==rows,'public capture changed')
    tests=[]
    for n,rule in enumerate(RULES):
        run(['iverilog','-g2012','-s','witness','-P',f'witness.MODE={mode}','-P',f'witness.RULE={n}',
             '-o',str(tmp/'w.vvp'),'rtl/slot.v','rtl/witness.sv'])
        w=run(['vvp','w.vvp'],tmp,True)
        m=re.search(r'OBS MODE=(\d) RULE=(\d) t=(\d+) expected=(\d) observed=(\d)',w.stdout)
        need(m and tuple(map(int,m.groups()[:2]))==(mode,n),f'no pin observation for {mode}/{rule}')
        _,_,mini,expected,observed=map(int,m.groups())
        k=[1,6,11][n//2]
        pin='in_ready' if n//2==1 else 'out_valid'
        need(observed==rows[k][pin] and observed==((mode>>(n//2))&1),'mode grid disagrees with waveform')
        need(expected==int(rule in ('FLOW','SWAP','DRAIN')),'testbench oracle mismatch')
        if expected==observed:
            need(w.returncode==0 and 'PASS' in w.stdout,'positive witness failed')
        else:
            need(w.returncode!=0 and 'contract mismatch' in w.stdout,'negative witness passed')
        tests.append(dict(rule=rule,pin=pin,expected=expected,observed=observed,at=rows[k]['t'],replay_ns=mini,passed=w.returncode==0))
    return dict(mode=mode,rows=rows,tests=tests,vcd_sha256=hashlib.sha256(dst.read_bytes()).hexdigest())
def transition(mode,fault,out):
    yosys=shutil.which('yowasp-yosys') or shutil.which('yosys')
    need(yosys,'yosys or yowasp-yosys required')
    script=(f'read_verilog rtl/slot.v rtl/proof.v; chparam -set MODE {mode} -set FAULT {fault} check; '
            'prep -top check -flatten; sat -seq 2 -prove-skip 1 -prove ok 1 -show-inputs -show full,saved')
    p=run([yosys,'-p',script])
    status=re.search(r'SAT proof finished - (.+)',p.stdout)
    need(status and ('SUCCESS!' if fault==0 else 'FAIL!') in status[1],'unexpected proof result')
    names=re.findall(r'^\s*1\s+\\(\w+)\s+(\d+)\s+',p.stdout,re.M)
    result=dict(mode=mode,fault=fault,proved=fault==0,statement=status[1],example={k:int(v) for k,v in names})
    if fault:
        need(len(names)>=7,'missing witness for faulty implementation')
    return result
def main():
    arg=argparse.ArgumentParser()
    arg.add_argument('--output',type=Path,default=ROOT/'evidence')
    out=arg.parse_args().output.resolve()
    out.mkdir(parents=True,exist_ok=True)
    yosys=shutil.which('yowasp-yosys') or shutil.which('yosys')
    facts={'sim':run(['iverilog','-V']).stdout.splitlines()[0].strip(),'proof':run([yosys,'-V']).stdout.strip(),
           'sources':{file.name:hashlib.sha256(file.read_bytes()).hexdigest() for file in sorted((ROOT/'rtl').glob('*.*'))}}
    with tempfile.TemporaryDirectory() as d:
        captures=[rtlprobe(i,Path(d),out) for i in range(8)]
    proofs=[transition(i,0,out) for i in range(8)]+[transition(2,i,out) for i in (1,2,3)]
    data=dict(facts=facts,captures=captures,proofs=proofs)
    (out/'hardware.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8',newline='\n')
    print('8 configurations, 104 VCD edges, 48 RTL probes, 8 proof successes, 3 counterexamples')
if __name__=='__main__':
    main()

