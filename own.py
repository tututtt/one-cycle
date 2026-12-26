"""Review a single NEW design note on the local machine. No external endpoint."""
import argparse,json,os,subprocess,sys,tempfile
from pathlib import Path
from lab import ROOT,RULES,run
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("note",help="UTF-8 file containing a single requirement, 1–500 characters")
    p.add_argument("--confirm",choices=RULES,help="select this contract yourself after review")
    p.add_argument("--mode",type=int,choices=range(8),default=0)
    p.add_argument("--check-order", action="store_true", help="also swap both languages' answer choices and compare calibrated suggestions")
    args=p.parse_args()
    note=Path(args.note).read_text(encoding="utf-8-sig").strip()
    if not 0<len(note)<=500:raise SystemExit('Expected a single note of 1–500 characters')
    (ROOT/'local').mkdir(exist_ok=True)
    folder=Path(tempfile.mkdtemp(prefix="review-",dir=ROOT/'local'))
    file=folder/'requirement.json'
    file.write_text(json.dumps([{'id':'my-note','note':note}],ensure_ascii=False),encoding='utf8')
    for program in ('reader.mjs','handoff.mjs'):
        subprocess.run(['node',program,str(file),str(folder)],env={**os.environ,'PYTHON':sys.executable},cwd=ROOT,check=True)
    result=json.loads((folder/'decisions.json').read_text(encoding='utf8'))[0]
    print('Local proposal:',result['choice'],'/',result['why'])
    if args.check_order:
        extra=folder/'order'
        subprocess.run(['node','compare.mjs',str(file),str(extra)],cwd=ROOT,check=True)
        subprocess.run(['node','order-check.mjs',str(folder),str(extra),str(file)],cwd=ROOT,check=True)
        compare=json.loads((extra/'suggestions.json').read_text(encoding='utf8'))[0]
        print('Order check:',compare['choice'],'/',compare['why'])
        if result['choice']!=compare['choice']:
            print('Readers disagree. Check the wording against both possible pin values.')
    print('Private local directory:',folder)
    print('Choose the intended rule yourself. FLOW/PIPE = immediate/delayed on empty.')
    print('SWAP/WAIT = accept/stall on pop while full. KILL/DRAIN = drop/deliver on flush.')
    name=args.confirm or (input('Enter rule or press Return to hold: ').strip().upper() if sys.stdin.isatty() else '')
    if name not in RULES:
        print('Held. No confirmed test generated.');return
    i=RULES.index(name)
    sv=(ROOT/'rtl/slot.v').read_text()+'\n'+(ROOT/'rtl/witness.sv').read_text()
    (folder/'onecycle.sv').write_text(sv.replace('parameter integer MODE=0, parameter integer RULE=2',
        f'parameter integer MODE={args.mode}, parameter integer RULE={i}'),encoding='utf8')
    logs=[]
    for m in (args.mode,args.mode^(1<<(i//2))):
        exe=f'm{m}.vvp'
        run(['iverilog','-g2012','-s','witness','-P',f'witness.MODE={m}','-o',exe,'onecycle.sv'],folder)
        out=run(['vvp',exe],folder,True)
        if 'OBS ' not in out.stdout or (out.returncode!=0 and 'contract mismatch' not in out.stdout):raise ValueError('simulation error')
        logs.append({'mode':m,'match':out.returncode==0,'diagnostic':out.stdout.splitlines()[0]})
        print(logs[-1])
    if logs[0]['match']==logs[1]['match']:raise ValueError('inconclusive probe')
    (folder/'confirmed.json').write_text(json.dumps(dict(selected=name,tests=logs),indent=2),encoding='utf8')
if __name__=='__main__':main()
