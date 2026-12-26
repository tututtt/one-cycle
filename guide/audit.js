function status(r){
 if(r.choice==='ASK')return flag(L('Review','待复核'))
 return key(r)===r.choice?flag(L('Correct','正确'),'pass'):flag(L('Wrong','判错'),'fail')
}
function audit(){
 const z=D[cohort],b=z.metrics.direct,s=z.metrics.review
 const bar=hero(L('When the reader gets it wrong','模型也会读错'),L('Five replies from one local model. A candidate needs three matching focused readings and no veto.','同一本地模型回答五次。四种聚焦问法中至少三种一致，且通过冲突检查，才给出建议。'),tabs('set',[['fresh',L('Additional 48','追加 48 条')],['evidence',L('Original 72','原始 72 条')]],cohort))
 const top=metrics([[b.exact+' / '+s.n,L('Direct · exact','直接问答 · 判对')],[s.exact+' / '+s.n,L('With checks · exact','复核流程 · 判对')],[s.reviews,L('Sent for review','留待人工复核')],[s.errors.length+' / '+s.decided,L('Wrong proposals','错误建议 / 具体建议')]])
 const left='<div class="white"><div class="spread"><h2>'+L('Review queue','复核队列')+'</h2>'+btn('download','csv',L('Save CSV','下载 CSV'),null,'sm')+'</div><div class="row" style="margin-top:12px">'+tabs('filter',[['all',L('All','全部')],['wrong',L('Wrong','错误')],['hold',L('Held','暂缓')],['right',L('Right','正确')]],filter)+'<input aria-label="Filter by note or ID" id="query" type="search" placeholder="'+L('Search by ID or text','编号或原文')+'" style="min-width:100px;width:100%;font-size:14px;font-weight:400"></div><div class="results" id="results"></div></div>'
 const right='<section class="auditInfo" id="detail">'+detail()+'</section>'
 const table='<table class="matrix"><tr><th>'+L('Approach','方法')+'</th><th>'+L('Exact','判对')+'</th><th>'+L('Both correct','成对判对')+'</th><th>'+L('Median','中位')+'</th><th>p95</th></tr>'+['direct','pilot','review'].filter(k=>z.metrics[k]).map(k=>{let v=z.metrics[k];return '<tr><td>'+({direct:L('Direct','直接问'),pilot:L('Pilot','初版'),review:L('Checked','复核')})[k]+'</td><td>'+v.exact+'/'+s.n+'</td><td>'+v.good_pairs+'/'+v.pairs+'</td><td>'+v.median_ms+' ms</td><td>'+v.p95_ms+' ms</td></tr>'}).join('')+'</table>'
 return bar+top+'<div class="audit">'+left+right+'</div><details class="paper"><summary>'+L('Scoring, matched pairs and latency','计分、成对结果和用时')+'</summary>'+table+'<p>'+L('Exact includes '+s.correct_holds+' correctly deferred notes. Deferring a decidable note scores zero. Both sides of a minimal pair must be correct. Latencies sum the local requests per note, excluding startup and simulation.','判对数包含 '+s.correct_holds+' 条正确暂缓。清晰要求被暂缓按错计。两条相反的要求都判对才算一对。延迟为单条本机推理请求之和，不含启动及仿真。')+'</p><p class="small">'+L('All examples are synthetic and author-labeled. The first 72 informed design revisions. The additional set shares vocabulary. Accuracy on new designs is unknown.','所有样例均为自行构造和标注。前 72 条参与了方案改进，追加样例与它们共用部分词汇。真实设计上的准确率未知。')+'</p></details>'
}
function subset(){
 const s=($('query')?.value||'').trim().toLowerCase()
 return D[cohort].rows.filter(r=>((filter==='wrong'&&r.choice!=='ASK'&&r.choice!==key(r))||(filter==='hold'&&r.choice==='ASK')||(filter==='right'&&r.choice!=='ASK'&&r.choice===key(r))||filter==='all')&&(r.id+' '+r.note).toLowerCase().includes(s))
}
function fillResults(){
 const result=$('results'),scroll=result.scrollTop,rows=subset()
 result.innerHTML=rows.map(r=>btn('select',r.id,'<div class="spread"><b class="mono">'+r.id+' &nbsp; '+r.choice+'</b>'+status(r)+'</div><span class="clip">'+esc(r.note)+'</span>',null,'listitem'+(r.id===chosen?' picked':''))).join('')||'<p>'+L('No matches.','没有匹配项。')+'</p>'
 result.scrollTop=scroll
}
function detail(){
 const a=byId[chosen],gold=key(a)
 const intent={empty:['FLOW','PIPE'],full:['SWAP','WAIT'],clear:['DRAIN','KILL'],other:[]}[a.scope]
 const current=manual||a.choice
 const test=D.hw.captures[0].tests.find(t=>t.rule===current)
 const v=test?'<b>'+test.pin+' = '+test.expected+' · '+test.at+' ns</b> &nbsp; '+flag(test.passed?L('M0 matches','M0 符合'):L('M0 differs','M0 不符'),test.passed?'pass':'fail'):'<b>'+L('No check selected','未选定检查')+'</b>'
 const message=({H18:L('“拒绝” means refuse. Accepting Y would reverse the requirement. Try WAIT.','“拒绝”要求阻止写入，模型误读成了接收。试选 WAIT。'),H26:L('The counter must advance once. Try DRAIN.','计数器应增加一次。试选 DRAIN。'),H27:L('The item must still reach the consumer. Try DRAIN.','必须交付旧项。试选 DRAIN。')})[a.id]
 return '<div class="spread"><span class="label">'+a.id+' · '+a.scope+' · '+a.ms+' ms</span>'+status(a)+'</div><blockquote>'+esc(a.note)+'</blockquote><div class="row"><span class="small">Spark</span>'+flag(a.choice)+'<span class="small">'+L('Reference','参考标签')+'</span>'+flag(gold)+'</div>'+showRaw(a)+
 '<div class="shelf"><h3>'+L('Review the interpretation','人工核对含义')+'</h3><p>'+(message||L('Changes apply only to this replay. The original scores stay frozen.','选择仅改变下方复核结果，原始分数保持不变。'))+'</p><div style="margin:10px 0">'+tabs('manual',intent.concat('ASK').map(k=>[k,k]),current)+'</div><div class="row mono">'+v+'</div></div>'+
 '<div class="spread" style="margin-top:8px"><small>'+L('Original decision','原始决策')+' · '+a.why+'</small>'+(test?btn('download','review',L('Save this check ↓','下载当前检查 ↓'),null,'link'):'')+'</div>'
}
