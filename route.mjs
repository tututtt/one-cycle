// Routing uses event nouns only. It cannot decide pass/fail or signal polarity.
export function choose(note){
 if(/flush|clear|清空|清除|冲刷/i.test(note))return 'clear'
 if(/full|occupied|replacement|replac|pop\b|dequeue|with a word stored|fills the only|vacat|满|一进一出|占用|补位|已有/i.test(note))return 'full'
 if(/empty|first|nothing is stored|no buffered|no storage|空|首字|第一|没存数/i.test(note))return 'empty'
 return 'other'
}
const modes={empty:['FLOW','PIPE'],full:['SWAP','WAIT'],clear:['DRAIN','KILL'],other:['ASK','ASK']}
export function request(reading,note){
 if(reading.id==='direct')return {messages:[{role:'system',content:reading.prompt},{role:'user',content:note}],grammar:'root ::= [ABCDEFG]'}
 const family=choose(note)
 if (reading.bank) {
  const [a,b]=reading.bank[family]
  const text=reading.prompt.replace('{a}',a).replace('{b}',b).replace('{text}',()=>note)
  return {messages:[{role:'user',content:text}],grammar:'root ::= '+[a,b].map(x=>JSON.stringify(x)).join(' | ')}
 }
 const make=x=>({role:'user',content:x+'\n'+reading.qs[family]})
 const examples=(reading.examples[family]||[]).flatMap(([x,y])=>[make(x),{role:'assistant',content:y}])
 return {messages:[{role:'system',content:reading.prompt},...examples,make(note)],grammar:'root ::= [YNU]'}
}
export function decode(reading,note,raw){
 const c=raw.trim()
 if(reading.id==='direct')return reading.map[c]||'INVALID'
 const modesHere=modes[choose(note)]
 if(reading.bank) return modesHere[reading.bank[choose(note)].indexOf(c)]||'INVALID'
 if(c==='U')return 'ASK'
 if(!/^[YN]$/.test(c))return 'INVALID'
 return modesHere[Number((c==='N')!==reading.flip)]
}
export function caution(s){
 if(choose(s)!=='clear' && /empty|空槽|空时/i.test(s) && /full|满/i.test(s))return true
 const uncertain=/[?？]|undecided|pending approval|not (specified|decided)|unknown|unresolved|either|under (review|discussion)|to be (decided|confirmed)|will decide|待定|未定|尚无|未决定|留到|都可以|尚未|未说明|没说/i
 const conflict=/\b(?:must|shall)\b[^.]{0,100}\b(?:and|but)\s+(?:must|shall)\b|同时要求.{1,70}又|(?:必须|应当).{1,60}(?:也|又)(?:必须|应当)/i
 return uncertain.test(s)||conflict.test(s)
}
// A literal level is a veto, never a replacement for Spark's decision.
export function veto(note,candidate){
 const signal=choose(note)==='full'?'in_ready':'out_valid'
 const text=note.toLowerCase().split(signal).at(-1)
 if(text===note.toLowerCase())return false
 const low=/^(?:\s|须|为|同周期|本拍|置|至|[=:]|保持|拉|应|当拍|to )*(?:0|零|低|low\b)/i.test(text)
 const high=/^(?:\s|须|为|同周期|置|至|[=:]|保持|拉|应|当拍|to )*(?:1|一|高|high\b)/i.test(text)
 const one=['FLOW','SWAP','DRAIN'].includes(candidate)
 return one?low:high
}
export function decide(note,votes){
 const [direct,pins,verb,timing,english]=votes
 const family=choose(note), [a,b]=modes[family]
 const positive=[pins,verb,timing,english].filter(x=>x===a).length
 const negative=[pins,verb,timing,english].filter(x=>x===b).length
 const lead=positive>negative?a:negative>positive?b:'ASK'
 const hold=why=>({choice:'ASK',why,lead})
 if(family==='other'||caution(note))return hold('scope')
 if(votes.includes('INVALID'))return hold('format')
 if(lead==='ASK'||Math.max(positive,negative)<3)return hold('disagree')
 if(veto(note,lead))return hold('pin veto')
 if(direct!=='ASK'&&direct!==lead&&Math.max(positive,negative)<4)return hold('cross-check')
 return {choice:lead,why:'agreement',lead}
}

