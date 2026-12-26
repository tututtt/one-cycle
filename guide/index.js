function proof(){
 const p=D.hw.proofs,receipt=D.fresh.receipt
 const rows=p.filter(x=>x.fault===0).map(proof=>{
 let tests=D.hw.captures[proof.mode].tests.filter(t=>t.passed)
 return '<tr><td class="mono">M'+proof.mode+'</td>'+tests.map(t=>'<td class="mono">'+t.rule+'</td>').join('')+'<td>'+flag('PASS','pass')+'</td></tr>'}).join('')
 const errors=[L('Loses a replacement byte','同拍替换字节没存入'),L('Drops a word on a stall','暂停时丢失旧字'),L('Retains data after flush','清空后数据仍在')]
 return hero(L('A passing test needs a failing control','用故障反查测试是否有效'),L('A language suggestion, a measured waveform and a transition proof answer different questions.','模型给出建议，波形记录观测值，形式工具检查状态转换。'))+
 '<div class="evidence"><div class="white"><h2>'+L('Eight contract combinations','八种接口约定')+'</h2><p>'+L('Icarus Verilog ran all six probes against each implementation. The three matching rules are shown.','每个配置运行六项 Icarus Verilog 检查，表中列出其中匹配的三项。')+'</p><div class="scroller"><table class="matrix"><tr><th>Mode</th><th>Empty</th><th>Full</th><th>Flush</th><th>Yosys</th></tr>'+rows+'</table></div><p class="small">'+L('Yosys checked the two-state transition from arbitrary initial occupancy, byte and inputs. No physical timing or clock-domain verification.','Yosys 在二值模型中检查任意初始占用、字节和输入下的单步转换。未验证跨时钟时序或物理实现。')+'</p></div><div class="gap"><div class="white"><h2>'+L('Three deliberate RTL faults','三个刻意引入的 RTL 错误')+'</h2>'+p.filter(x=>x.fault).map(x=>'<div class="flag"><b>'+errors[x.fault-1]+'</b><p class="mono small">M2 · full='+x.example.full+' · flush='+x.example.flush+' · out_ready='+x.example.out_ready+'<br>saved=0x'+hex(x.example.saved)+' · in_data=0x'+hex(x.example.in_data)+'</p></div>').join('')+'<p class="small">'+L('All three produced solver counterexamples.','三例均由求解器找到反例。')+'</p></div><div class="white"><h2>'+L('A damaged capture','采样数据损坏实验')+'</h2><p>'+L('A controlled copy of the 65 ns sample changed from 0 to X. The structured skill rejected it and preserved the previous CSV. Restoring the packet produced exactly the same bytes.','把 65 ns 采样副本的 0 改成 X，结构化技能拒绝写入，原 CSV 保持不变。恢复输入后重新运行，文件逐字节一致。')+'</p><div class="shelf mono small">StructuredSkillExecutor · '+esc(receipt.injection.challenge)+'<br>CSV · '+receipt.outputs.find(x=>x.name==='checks.csv').sha256.slice(0,24)+'…</div></div></div></div>'+
 '<details class="paper"><summary>'+L('Runtime, file hashes and proof results','运行环境、文件摘要和验证结果')+'</summary><pre>'+esc(JSON.stringify({run:D.fresh.runtime,receipt,hardware:D.hw.facts,proofs:p},null,2))+'</pre></details>'
}
function handle(e){
 const b=e.target.closest('[data-action]')
 if(!b)return
 const {action,id}=b.dataset
 if(action==='ordGroup'){ordGroup=id;ordFilter='all';ordId=id==='additional'?'H18':null}
 if(action==='ordFilter'){ordFilter=id;ordId=null}
 if(action==='ordRow'){
   const scroll=document.querySelector('.ordTable').scrollTop
   ordId=id;nav()
   document.querySelector('.ordTable').scrollTop=scroll
   if(!e.detail)document.querySelector('.entryLine.picked')?.focus({preventScroll:true})
   return
 }
 if(action==='trace')traceId=id
 if(action==='openNote'){
   if(id==='H18'){cohort='fresh';filter='wrong';manual='';chosen=id;location.hash='audit'}
   else {source=1;mode=0;index=2;slot=id==='N45'?0:1;location.hash='bench'}
   return
 }
 if(action==='sample'){loaded=id==='x'?badDump():D.vcd[+id];$('file').value='';inspect();return}
 if(action==='group'){source=+id;slot=mode=0;index=source?2:1}
 if(action==='note')slot=+id
 if(action==='cursor')index=+id
 if(action==='mode')mode=+id
 if(action==='mask')mask=+id
 if(action==='set'){cohort=id;filter='all';chosen=cohort==='fresh'?'H18':'N45';manual=''}
 if(action==='filter'){
   filter=id;$('query').value='';manual='';chosen=subset()[0]?.id||chosen
 }
 if(action==='manual'){manual=id;$('detail').innerHTML=detail();return}
 if(action==='select'){chosen=id;manual='';fillResults();$('detail').innerHTML=detail();return}
 if(action==='download'){
   if(id==='csv')return save('onecycle-'+cohort+'.csv',D[cohort].csv)
   if(id==='vcd')return save('m'+mode+'.vcd',D.vcd[mode])
   const sel=id==='review'?(manual||byId[chosen].choice):byId[base[source][slot]].choice
   if(!labels.includes(sel))return
   const m=id==='review'?0:mode
   return save('onecycle.sv',D.sv.replace('parameter integer MODE=0, parameter integer RULE=2','parameter integer MODE='+m+', parameter integer RULE='+labels.indexOf(sel)))
 }
 nav()
 const current=document.querySelector('[data-action="'+action+'"][data-id="'+id+'"]')
 if(current&&e.detail===0)current.focus({preventScroll:true})
}
function maskValue(){if($('bits')){const v=+$('mask').value;$('bits').textContent='0b'+v.toString(2).padStart(8,'0')+'   ·   '+D.integration.rows.map(r=>'REG_TYPE '+r.reg+' → '+r.cycles[v]).join('   /   ')}}
document.addEventListener('click',handle)
document.addEventListener('keydown',e=>{
 if(e.target.matches('svg [role=button]')&&['Enter',' '].includes(e.key)){e.preventDefault();handle(e)}
 if(['ArrowLeft','ArrowRight'].includes(e.key)&&document.querySelector('.wave')&&!e.target.matches('input,select')){
  e.preventDefault();index=Math.max(0,Math.min(source===1?4:3,index+(e.key==='ArrowLeft'?-1:1)));nav()
 }
})
document.addEventListener('input',e=>{
 if(e.target.id==='query'){fillResults();const q=subset();if(q.length){chosen=q[0].id;manual='';fillResults();$('detail').innerHTML=detail()}}
 if(e.target.id==='mask')maskValue()
})
$('lang').onclick=()=>{zh=!zh;nav();maskValue()}
window.addEventListener('hashchange',()=>{nav();maskValue();window.scrollTo(0,0)})
nav();maskValue()
