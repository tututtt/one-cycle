let ordGroup='test',ordFilter='all',ordId=null
function order(){
 const z=D.order[ordGroup],m=z.summary,t=m.after,n=t.n
 const list=z.items.filter(r=>ordFilter==='all'||(ordFilter==='changed'&&r.before!==r.after)||
 (ordFilter==='regress'&&r.before===r.gold&&r.after!==r.gold)||
 (ordFilter==='wrong'&&r.after!=='ASK'&&r.after!==r.gold))
 const focus=list.find(x=>x.id===ordId)||list.find(x=>x.before!==x.after&&x.gold===x.after)||list[0]
 const title=hero(L('Would swapping A and B change the answer?','换个顺序，判断会变吗？'),
  L('Hold the design note fixed. Ask the same question twice per language, with the two actions reversed.','保持规格不变。中英文各问两次，第二次交换两个选项的位置。'),
  tabs('ordGroup',[['test',L('New 60','新测 60 条')],['additional',L('Development 48','调试 48 条')]],ordGroup))
 const head=metrics([[m.before.exact+' → '+t.exact,L('Exact decisions out of ','判对条数，共 ')+n+L('',' 条')],
 [t.errors.length+' / '+t.decided,L('Wrong out of proposed','错误建议 / 具体建议')],[t.reviews,L('Sent to review','暂缓判定')],
 [m.meaning_switched+' / '+m.language_pairs,L('Order-sensitive pairs','换序后语义翻转')]])
 const groups=[['all',L('All','全部')],['changed',L('Changes','变化')],['regress',L('Regressions','退步')],['wrong',L('Wrong','误判')]]
 const table=list.map(x=>{
  const tone=x.after==='ASK'?'':x.after===x.gold?'pass':'fail'
  return btn('ordRow',x.id,'<span class="mono">'+x.id+'</span><span>'+x.before+' → '+x.after+'</span>'+flag(x.gold,tone),null,'entryLine'+(x.id===focus.id?' picked':''))
 }).join('')
 const side='<aside class="white">'+tabs('ordFilter',groups,ordFilter)+'<div class="entryLine label"><span>ID</span><span>'+L('Base → checked','原版 → 换序后')+'</span><span>'+L('Key','参考')+'</span></div><div class="ordTable">'+(table||'<p>'+L('No examples here.','没有相符的记录。')+'</p>')+'</div></aside>'
 let body='<div class="white"><h2>'+L('No matching notes','没有匹配项')+'</h2><p>'+L('Select a different filter to see the recorded replies.','切换筛选条件以查看实测记录。')+'</p></div>'
 if(focus){
  const a=focus
  const options={empty:['FLOW','PIPE'],full:['SWAP','WAIT'],clear:['DRAIN','KILL']}[a.scope]
  const tracks=[L('English','英文'),L('Chinese','中文')].map((lang,i)=>{
   if(!options)return ''
   const pos=2*i,one=a.raw[pos],two=a.raw[pos+1],conflict=one===two
   const pick=(ab,reverse)=>{const pair=reverse?[...options].reverse():options;return '<div class="pairChoice">'+pair.map((s,j)=>'<span class="'+(ab==='AB'[j]?'selected':'')+'">'+('AB'[j])+' · '+s+'</span>').join('')+'</div>'}
   return '<div class="onePair"><div><b>'+lang+'</b><br><small style="color:'+(conflict?'#ffbb94':'#81ead8')+'">'+(conflict?L('Flips','语义翻转'):L('Stable','语义一致'))+'</small></div>'+pick(one,false)+'<span>⇄</span>'+pick(two,true)+'</div>'
  }).join('')
  const ans=options?tracks:'<p class="small">'+L('Outside the three event families. No extra calls made.','不属于三类事件，未额外调用模型。')+'</p>'
  const block='<div class="scope workload"><div class="spread"><span class="label">'+a.id+' · '+a.scope+'</span><span class="small">'+L('Mint marks the selected action.','浅绿色为实测选择。')+'</span></div><h2 style="margin:14px 0 17px">'+esc(a.note)+'</h2>'+ans+'</div>'
  const correct=a.after===a.gold
  const cl=a.after==='ASK'?'':correct?'pass':'fail'
  const msg=a.after==='ASK'?L('A designer must resolve this note before using a check.','交给设计者确认后再决定测试条件。'):correct?L('This suggestion matches the authored label. Review the wording before applying it.','建议与参考标签相符。应用前仍需确认真实设计意图。'):L('This proposal contradicts the authored label. Keep this counterexample in the record.','这一建议与参考标签冲突。这条误判保留在统计中。')
  body='<div class="gap">'+block+'<div class="lower"><div class="row">'+flag(a.before)+' → '+flag(a.after,cl)+'<span class="mono">'+L('Reference ','参考 ')+a.gold+'</span></div><p>'+msg+'</p><p class="mono small">'+L('Model calls ','推理用时 ')+a.ms+' ms · '+L('margin ','判定分数 ')+(a.score==null?'—':a.score.toFixed(3))+' · '+a.why+'</p></div></div>'
 }
 const note=L('The original 72 supplied 60 labeled training rows. The additional 48 helped choose features. The new 60 were written after freezing the rule. All sets are synthetic.','最初 72 条中有 60 条用于拟合，追加的 48 条用于选择特征，规则固定后再编写 60 条。全部为合成样例。')
 const foot=L('The score comes from a ridge fit using the two order-adjusted log-probability gaps and the original vote balance. A margin below 0.2 in magnitude, missing evidence or a veto sends the note to review.','得分由岭回归计算，输入为两种语言换序后的对数概率差和原始投票差。得分绝对值低于 0.2、证据缺失或存在冲突时，留给人复核。')
 return title+head+'<div class="ordGrid">'+side+body+'</div><section class="paper"><h3>'+L('What changed','结果对比')+'</h3><p>'+L(m.improved+' improvements and '+m.regressed+' regressions. Both sides correct on '+t.good_pairs+' of '+t.pairs+' wording pairs. Median local request total rose from '+m.before.median_ms+' to '+t.median_ms+' ms.','从错到对 '+m.improved+' 条，从对到错 '+m.regressed+' 条。'+t.pairs+' 对措辞中有 '+t.good_pairs+' 对两边都判对。推理请求累计耗时的中位数从 '+m.before.median_ms+' 增至 '+t.median_ms+' 毫秒。')+'</p><p class="small">'+note+' '+foot+'</p></section>'
}
