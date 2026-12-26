"""Independent integration exercise on an unmodified MIT-licensed AXI Stream register."""
from pathlib import Path
import subprocess,tempfile,json,hashlib
here=Path(__file__).resolve().parent
vendor=(here/'axis_register.v').read_bytes()
blob=hashlib.sha1(b'blob '+str(len(vendor)).encode()+b'\0'+vendor).hexdigest()
if blob!='93fe0bee6ff1f50d1e2236f5babc283bada2f1a2':raise ValueError('Upstream bytes differ')
records=[]
for typ in [0,1,2]:
    with tempfile.TemporaryDirectory() as d:
        dest=Path(d)/'traffic.vvp'
        subprocess.run(['iverilog','-g2012','-s','traffic','-P',f'traffic.REG_TYPE={typ}','-o',str(dest),'axis_register.v','traffic.sv'],cwd=here,check=True)
        result=subprocess.run(['vvp',str(dest)],cwd=d,text=True,capture_output=True,timeout=30)
        if result.returncode:raise ValueError(result.stdout[-800:]+result.stderr[-200:])
        traces={'0':[],'170':[],'255':[]}
        cycles=[]
        for line in result.stdout.splitlines():
            if line.startswith('EDGE '):
                _,mask,*args=line.split()
                traces[mask].append(list(map(int,args)))
            if line.startswith('DONE '):
                _,mask,n=line.split()
                if int(mask)!=len(cycles):raise ValueError('sequence')
                cycles.append(int(n))
        if len(cycles)!=256 or any(len(v)!=cycles[int(k)] for k,v in traces.items()):raise ValueError('incomplete')
        print('REG_TYPE',typ,'always ready / worst:',cycles[-1],max(cycles))
        records.append(dict(reg=typ,cycles=cycles,traces=traces))
(here/'traffic.json').write_text(json.dumps(dict(blob=blob,rows=records),separators=(',',':'))+'\n',encoding='utf8',newline='\n')
