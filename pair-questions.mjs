import {choose} from './route.mjs'
export const choices={empty:['FLOW','PIPE'],full:['SWAP','WAIT'],clear:['DRAIN','KILL']}
export const actions={
 en:{full:['Accept the next write immediately when full and reading.','Refuse the new word while reading out of a full slot.'],
     clear:['Deliver the stored word before clearing.','Drop the last word without delivering it.'],
     empty:['Deliver the new word on the same edge, no waiting.','Hold the first incoming word for at least one cycle.']},
 zh:{full:['允许读出旧数据的同时写入下一笔，接受写入。','读走旧数据的同一拍拒绝写入，新数据需要等待。'],
     clear:['让下游读到旧数据，记作一次有效传输。','不把旧数据交给下游，这次不能算有效传输。'],
     empty:['首字输入和输出在同一拍，立即直通。','第一笔数据先寄存，当拍不能读，延迟一拍。']}
}
export function makePair(note,lang,swapped){
 const options=actions[lang][choose(note)]
 const [a,b]=swapped?[options[1],options[0]]:options
 const text=lang==='en'?'Review note: '+note+'\nWhich statement best matches this requirement?\nA. '+a+'\nB. '+b+'\nRespond with only A or B.':
 '设计要求：'+note+'\n哪种行为符合这段话的最终要求？\nA. '+a+'\nB. '+b+'\n只回复 A 或 B。'
 return [{role:'user',content:text}]
}
