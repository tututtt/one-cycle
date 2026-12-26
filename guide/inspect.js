// Deliberately narrow importer for the flat, 1 ps Icarus dump produced by rtl/probe.sv.
const testsFor=['FLOW','PIPE','SWAP','WAIT','KILL','DRAIN']
function parseCapture(text){
 if (text.length>1024*1024 || !/\$timescale\s+1ps\s+\$end/.test(text))throw Error(L('Expected the 1 ps probe dump.','只接受探针导出的 1 ps 文件。'))
 const names=new Map(),values=new Map(),rows=[]
 let ns=-1,prior
 for(const raw of text.split(/\r?\n/)){
   const s=raw.trim()
   if(s.startsWith('$var ')){
     const w=s.split(/\s+/)
     if(names.has(w[3])||[...names.values()].includes(w[4])||names.size>32)throw Error('Duplicate or excessive VCD declarations')
     names.set(w[3],w[4]);continue
   }
   if(s.startsWith('#')){const t=Number(s.slice(1));if(!Number.isSafeInteger(t)||t<=ns)throw Error('Invalid time grid');ns=t;prior=new Map(values);continue}
   if(ns<0||!s||s.startsWith('$'))continue
   const hit=s.match(/^(?:([01xz])(.+)|b([01xz]+)\s+(\S+))$/i)
   if(!hit||!names.has(hit[2]||hit[4]))throw Error('Unsupported VCD record')
   const name=names.get(hit[2]||hit[4]),bits=hit[1]||hit[3]
   if(name==='clk'&&bits==='1'&&prior.get('clk')===0)rows.push({t:ns/1000,...Object.fromEntries(prior)})
   values.set(name,/[xz]/i.test(bits)?'x':parseInt(bits,2))
 }
 if(rows.length!==13)throw Error(L('Expected 13 rising edges.','需要 13 个上升沿。'))
 return rows
}
function inspectCapture(text,rule){
 const rows=parseCapture(text),ref=D.hw.captures[0].rows
 for(const [i,r] of rows.entries()){
   // The retry drive at 75 ns depends on whether the offer was accepted at 65.
   const fix=i===7&&rows[6].in_ready===1
   for(const sig of ['t','reset','flush','in_valid','out_ready','in_data']){
     const target=fix&&['in_valid','in_data'].includes(sig)?0:ref[i][sig]
     if(r[sig]!==target)throw Error('Stimulus mismatch · '+sig+' @ '+ref[i].t+' ns')
   }
   if(!r.reset)for(const sig of ['out_valid','in_ready','full']){
    if(![0,1].includes(r[sig]))throw Error('X/Z · '+sig+' @ '+r.t+' ns')
   }
 }
 const j=testsFor.indexOf(rule)
 if(j<0)throw Error('Select a contract')
 const row=rows[[1,6,11][Math.floor(j/2)]]
 if(row.full!==(j<2?0:1))throw Error('Slot precondition not established')
 const pin=j===2||j===3?'in_ready':'out_valid'
 const expected=Number([0,2,5].includes(j))
 return {ok:expected===row[pin],rule,t:row.t,pin,expected,got:row[pin]}
}
function badDump(){
 // Change only the level set on in_ready between 55 and 65 ns.
 const v=D.vcd[0],symbol=v.match(/\$var wire 1 (\S+) in_ready/)[1]
 return v.replace('\n#65000\n','\nx'+symbol+'\n#65000\n')
}
let loaded=null
function importer(){
 return '<section class="white" style="margin-top:16px" id="inspect"><div class="spread"><h2>'+L('Check another capture','读取另一份波形')+'</h2><div class="row">'+btn('sample','0','M0')+btn('sample','2','M2')+btn('sample','x',L('Inject X','注入 X'))+'</div></div><p>'+L('Choose a recorded example or a VCD from the supplied probe. The file stays on your device. This reader checks one sampled control pin.','选用现成例子，或读取配套探针产生的 VCD。文件只在本设备内处理，这里只复查一个控制引脚。')+'</p><div class="row line"><select aria-label="Rule" id="rule">'+testsFor.map(k=>'<option '+(k==='SWAP'?'selected':'')+'>'+k+'</option>').join('')+'</select><input style="max-width:100%;font-size:13px" type="file" id="file" accept=".vcd"><span id="finding" class="mono" role="status"></span></div></section>'
}
function inspect(){
 if(!$('finding'))return
 try{
   const r=inspectCapture(loaded??D.vcd[0],$('rule').value)
   $('finding').innerHTML=flag(r.ok?L('Match','相符'):L('Mismatch','不符'),r.ok?'pass':'fail')+' '+r.t+' ns · '+r.pin+' = '+r.got+L(' · expected ',' · 要求 ')+r.expected
 }catch(err){$('finding').textContent=L('Held for review · ','退回复核 · ')+err.message}
}
document.addEventListener('change',async e=>{
 if(e.target.id==='file'){
   const f=e.target.files[0];if(!f)return
   if(f.size>1048576){loaded='';inspect();return}
   try{loaded=await f.text()}catch{loaded=''}
   inspect()
 }else if(e.target.id==='rule')inspect()
})
