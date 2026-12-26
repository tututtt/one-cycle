// Routing uses event nouns only. It cannot decide pass/fail or signal polarity.
export function choose(note){
 if(/flush|clear|清空|清除|冲刷/i.test(note))return 'clear'
 if(/full|occupied|replacement|replac|pop\b|dequeue|with a word stored|vacat|满|一进一出|占用|补位|已有/i.test(note))return 'full'
 if(/empty|first|nothing is stored|no buffered|no storage|空|首字|第一|没存数/i.test(note))return 'empty'
 return 'other'
}
const modes={empty:['FLOW','PIPE'],full:['SWAP','WAIT'],clear:['DRAIN','KILL'],other:['ASK','ASK']}
export function request(reading,note){
 if(reading.id==='direct')return {messages:[{role:'system',content:reading.prompt},{role:'user',content:note}],grammar:'root ::= [ABCDEFG]'}
 const family=choose(note)
 const make=x=>({role:'user',content:x+'\n'+reading.qs[family]})
 const examples=(reading.examples[family]||[]).flatMap(([x,y])=>[make(x),{role:'assistant',content:y}])
 return {messages:[{role:'system',content:reading.prompt},...examples,make(note)],grammar:'root ::= [YNU]'}
}
export function decode(reading,note,raw){
 const c=raw.trim()
 if(reading.id==='direct')return reading.map[c]||'INVALID'
 const modesHere=modes[choose(note)]
 if(c==='U')return 'ASK'
 if(!/^[YN]$/.test(c))return 'INVALID'
 return modesHere[Number((c==='N')!==reading.flip)]
}
export function caution(s){
 if(choose(s)!=='clear' && /empty|空槽|空时/.test(s) && /full|满/.test(s))return true
 return /[?？]|unresolved|unspecified|either|undecided|not specified|待定|未定|都可以|留到|未决定|未知|尚无|尚未|未说明|没说/i.test(s)
}

export function decide(note,votes) {
  if (choose(note)==='other' || caution(note)) return {choice:'ASK',why:'scope'}
  const concrete=votes.filter(v=>!['ASK','INVALID'].includes(v))
  if(votes.includes('INVALID'))return {choice:'ASK',why:'format'}
  if(new Set(concrete).size>1)return {choice:'ASK',why:'disagree'}
  if(concrete.length<2)return {choice:'ASK',why:'low evidence'}
  return {choice:concrete[0],why:'agreement'}
}

