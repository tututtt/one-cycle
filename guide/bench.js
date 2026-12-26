'use strict'
const D=JSON.parse(document.getElementById("data").textContent)
const $=id=>document.getElementById(id)
let zh=navigator.language.startsWith('zh'),source=1,slot=0,mode=0,index=2,chosen='H18',cohort='fresh',filter='all',manual='',mask=255,gap=false
const L=(a,b)=>zh?b:a
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const hero=(a,b,c='')=>'<div class="spread hero"><div><h1>'+a+'</h1><p class="sub">'+b+'</p></div>'+c+'</div>'
const btn=(action,id,label,sel,cl='')=>'<button class="'+cl+'" data-action="'+action+'" data-id="'+esc(id)+'"'+(sel==null?'':' aria-pressed="'+!!sel+'"')+'>'+label+'</button>'
const tabs=(action,arr,val)=>'<div class="tabs">'+arr.map(([id,label])=>btn(action,id,label,id===val)).join('')+'</div>'
const flag=(value,k='')=>'<span class="chip '+k+'">'+esc(value)+'</span>'
const key=(d)=>D.key[d.id].label
const byId=Object.fromEntries([...D.evidence.rows,...D.fresh.rows].map(x=>[x.id,x]))
const labels=['FLOW','PIPE','SWAP','WAIT','KILL','DRAIN']
const base=[['N13','N20'],['N45','N55'],['N41','N54']]
const translate={N45:'When full, read the old word and accept its replacement on the same edge.',N55:'When full, read the old word only. The writer must wait.',N41:'The receiver is ready. Deliver the stored word even when flush coincides.',N54:'The receiver is ready. Suppress delivery when flush coincides.',N13:'空槽的首字取消寄存延时，本拍就交付。',N20:'空槽的首字不再直通，先经寄存器。'}
function nav(){
 const items=[['bench',L('Waveforms','波形复核')],['traffic',L('Real RTL','开源实测')],['audit',L('Spark readings','模型判读')],['proof',L('Verification','验证记录')]]
 items.splice(1,0,['record',L('Local run','本地实测')])
 items.splice(4,0,['order',L('Order test','换序实验')])
 const h=location.hash.slice(1),page=items.some(i=>i[0]===h)?h:'bench'
 $('nav').innerHTML=items.map(([k,t])=>'<a aria-current="'+(page===k)+'" href="#'+k+'">'+t+'</a>').join('')
 $('lang').textContent=zh?'EN':'中文'
 $('foot').textContent=L('Recorded local runs · No network required','本地实测记录 · 离线可用')
 document.documentElement.lang=zh?'zh-Hans':'en'
 document.body.className=zh?'chinese':''
 $('main').innerHTML=({bench,traffic,audit,proof,record,order})[page]()
 if(page==='audit')fillResults()
 if(page==='proof'){$('main').insertAdjacentHTML('beforeend',importer());loaded=null;inspect()}
}
function save(name,data){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));link.download=name
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
function showRaw(r){
 return '<div>'+[L('Direct','直接问'),L('Pin','引脚'),L('Verb','动作'),L('Timing','时序'),L('English','英文')].map((v,j)=>'<div class="raw"><small>'+v+'</small><span>'+esc(r.raw[j])+'</span><span class="mono">'+r.votes[j]+'</span></div>').join('')+'</div>'
}
function hex(v){return v==='x'?'X':v.toString(16).padStart(2,'0').toUpperCase()}
function wave(rows,check,j){
 const n=rows.length,x0=134,W=(816-x0)/n,H=346
 const pins=['in_valid','in_ready','in_data','out_ready','out_valid','out_data','flush']
 const left=k=>x0+k*W,at=k=>left(k)+W/2
 let out='<svg class="wave" viewBox="0 0 840 '+H+'" role="group" aria-label="'+L('Captured samples just before rising edges','时钟上升沿前的采样值')+'">'
 out+='<rect x="'+left(j)+'" y="0" width="'+W+'" height="346" fill="#283f6c"/>'
 rows.forEach((r,i)=>{
   out+='<path d="M'+at(i)+' 35 V332" stroke="'+(i===j?'#9ab5f5':'#475e86')+'" stroke-dasharray="3 5"/>'
   out+='<text x="'+at(i)+'" y="24" text-anchor="middle" style="fill:'+(i===j?'#fff':'#b6c8ea')+'">'+r.t+' ns</text>'
 })
 pins.forEach((p,l)=>{
   const y=54+43*l,isBus=p.endsWith('data'),marked=p===check.pin
   out+='<text x="20" y="'+(y+5)+'"'+(marked?' class="ref"':'')+'>'+p+'</text>'
   out+='<path d="M'+x0+' '+(y+21)+' H816" stroke="#273c61"/>'
   let d=''
   rows.forEach((r,i)=>{
    const x=left(i),v=r[p],valid=r[p.split('_')[0]+'_valid']
    if(isBus){
      const tint=valid?'#87baff':'#526787'
      out+='<path d="M'+x+' '+y+' l7 -12 h'+(W-14)+' l7 12 -7 12 h-'+(W-14)+' z" fill="'+(valid?'#264976':'#1b3054')+'" stroke="'+tint+'"/><text text-anchor="middle" x="'+at(i)+'" y="'+(y+5)+'" style="fill:'+(valid?'#fff':'#8096b9')+'">'+(valid?'0x'+hex(v):'–')+'</text>'
    }else{
      d+=(i?' V':'M'+x+' ')+(y+(v?-10:10))+' H'+(x+W)
    }
    if(marked && check.at===r.t){
      let ry=y+(check.expected?-10:10)
      if(!check.passed)out+='<rect x="'+(x+1)+'" width="'+(W-2)+'" y="'+(y-18)+'" height="37" rx="5" fill="#fe705c" opacity=".19"/>'
      out+='<path d="M'+(x+3)+' '+ry+' h'+(W-6)+'" stroke="#ffcf75" stroke-width="3" stroke-dasharray="6 4"/>'
      out+='<circle cx="'+at(i)+'" cy="'+(y+(v?-10:10))+'" r="6" stroke="#122346" stroke-width="2" fill="'+(check.passed?'#68edcf':'#ff9686')+'"/>'
    }
   })
   if(!isBus)out+='<path d="'+d+'" stroke="'+(p==='flush'?'#b7adfa':'#68edcf')+'" stroke-width="2.7" fill="none" stroke-linejoin="round"/>'
 })
 rows.forEach((r,i)=>{out+='<g tabindex="0" role="button" aria-label="'+r.t+' ns" data-action="cursor" data-id="'+i+'"><rect x="'+left(i)+'" width="'+W+'" height="346" fill="transparent"/></g>'})
 return out+'</svg>'
}
function words(r){return '<span class="label"><b>'+r.id+'</b> · '+r.choice+'</span><strong>'+esc(r.note)+'</strong>'+((zh===!!/[\u4e00-\u9fcf]/.test(r.note))?'':'<p>'+esc(translate[r.id])+'</p>')}
function bench(){
 const group=base[source],a=byId[group[slot]],bit=1<<source,cap=D.hw.captures[mode],check=cap.tests.find(t=>t.rule===a.choice)
 const segment=[[0,4],[4,9],[9,13]][source], rows=cap.rows.slice(...segment)
 const r=rows[index],expected=check.expected,observed=check.observed
 const headings=[L('Can the first byte pass straight through?','首字能在当拍直接送出吗？'),L('Can B enter as A leaves?','读走 A 的同一拍，能写入 B 吗？'),L('Does the last byte survive a flush?','清空的那一拍，最后一个字还算数吗？')]
 const desc=[L('The slot starts empty. Both ends offer a transfer.','槽内没有数据，上下游同时请求传输。'),L('One slot. Two valid requirements. Select either note to test the very same capture.','同一个缓存槽，两份不同的规格。切换要求，复核同一份采样。'),L('The consumer is ready when the clear signal arrives.','缓存有数据，下游已就绪，清空信号同时到来。')]
 const title=hero(headings[source],desc[source],tabs('group',[[0,L('Empty','空槽')],[1,L('Full','满槽')],[2,L('Flush','清空')]],source))
 const left='<aside class="white"><div class="spread"><h2>'+L('Design notes','设计要求')+'</h2><span class="label">RTL · 8 BIT</span></div>'+group.map((id,i)=>btn('note',i,words(byId[id]),null,'note'+(slot===i?' picked':''))).join('')+
 '<div class="line"><div class="spread"><h3>Spark-X2.6 · 1.7B</h3>'+flag(a.choice)+'</div><p class="small">'+L('Local CPU · suggested check · ','本机 CPU · 建议检查 · ')+a.ms+' ms</p><div class="shelf"><div class="label">'+L('Check at ','采样时刻 ')+check.at+' ns</div><div class="num">'+check.pin+' = '+expected+'</div></div><details><summary>'+L('See five local replies','展开 5 条本地原始回答')+'</summary>'+showRaw(a)+'</details>'+
 '<div class="line row">'+btn('download','vcd',L('Save VCD','下载 VCD'),null,'sm')+btn('download','sv',L('Save testbench','下载测试文件'),null,'sm')+'</div><p class="small">'+L('Confirm intent before using the proposed test.','请先核对原意，再采用建议测试。')+'</p></div></aside>'
 const scope='<section class="scope"><div class="scopeHead spread"><h2>'+L('Rising-edge samples','上升沿采样')+'</h2><div class="small row"><span class="cut"><i></i>'+L('Measured','实际')+'</span><span class="cut"><i class="dash"></i>'+L('Required','要求')+'</span><span class="chip">M'+mode+'</span></div></div><div class="scroller">'+wave(rows,check,index)+'</div>'+
 '<div class="scopeEnd spread"><div class="row">'+btn('cursor',Math.max(0,index-1),'←')+'<b>'+r.t+' ns</b>'+btn('cursor',Math.min(rows.length-1,index+1),'→')+'</div><div>'+L('IN ','输入 ')+(r.in_valid&&r.in_ready?'0x'+hex(r.in_data):'—')+' &nbsp; / &nbsp; '+L('OUT ','输出 ')+(r.out_valid&&r.out_ready?'0x'+hex(r.out_data):'—')+'</div><span class="small">'+L('Before each ↑CLK','每个 ↑CLK 前')+'</span></div></section>'
 const fact=[mode?L('A1 reaches the receiver immediately.','下游在同一拍就收到了 A1。'):L('A1 enters the register. The first output handshake is at 25 ns.','A1 先寄存，25 ns 才发生首次输出握手。'),mode?L('The receiver takes A1 and the source transfers B2 at 65 ns. B2 exits at 75 ns.','65 ns 同时读出 A1、写入 B2。75 ns 读出 B2。'):L('A1 exits at 65 ns. B2 stays on the input until 75 ns and exits at 85 ns. No byte was lost.','65 ns 读出 A1。B2 保持至 75 ns 才被接收，85 ns 读出，没有丢字。'),mode?L('A1 leaves on the flush edge. The slot is empty afterward.','清空沿仍送出 A1，随后槽内为空。'):L('A1 is discarded on the flush edge. The receiver records no transfer.','清空沿撤销 A1，接收端不计入这次传输。')][source]
 const lower='<div class="lower"><div class="spread"><div><div class="row">'+flag(check.passed?L('Match','符合'):L('Mismatch','不符'),check.passed?'pass':'fail')+'<h2 class="mono">'+check.at+' ns · '+check.pin+' = '+observed+'</h2></div><p>'+fact+'</p></div>'+btn('mode',mode?0:bit,mode?L('Back to M0','恢复 M0'):L('Try M','切换至 M')+bit+' →',null,'primary')+'</div></div>'
 const details='<details class="paper"><summary>'+L('Reproduce the shortest check for this note','复现这条要求的最短检查')+'</summary><p>'+L('Use the downloaded onecycle.sv. Reset plus one empty-slot probe or one fill and one test edge. The mode switch loads an independently captured waveform. No model or simulator runs inside the page.','下载 onecycle.sv。复位之后，空槽测试需一拍，满槽和清空测试需要先写一拍、再检查一拍。切换配置会载入独立实测波形。页面内不运行模型或仿真器。')+'</p><pre>iverilog -g2012 -s witness -P witness.MODE='+mode+' -P witness.RULE='+labels.indexOf(a.choice)+' -o check.vvp onecycle.sv\nvvp check.vvp</pre><p>'+L('Expected result','预期结果')+' · '+(check.passed?'PASS':'contract mismatch')+' · '+check.replay_ns+' ns</p></details>'
 return title+'<div class="deck">'+left+'<div class="gap">'+scope+lower+'</div></div>'+details
}
