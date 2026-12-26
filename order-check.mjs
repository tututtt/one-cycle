// Additional, opt-in interpretation. This module never sees evaluation keys.
// Two presentational orders are averaged in the same semantic direction.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {choices,makePair} from './pair-questions.mjs'
import {choose,caution,veto,decide} from './route.mjs'
const root=path.dirname(fileURLToPath(import.meta.url))
const read=f=>JSON.parse(fs.readFileSync(path.resolve(root,f)))
const sha=x=>createHash('sha256').update(x).digest('hex')
const digest=f=>sha(fs.readFileSync(path.resolve(root,f)))
const check=(ok,reason)=>{if(!ok)throw Error(reason)}
export function makeFeatures(row,obs){
 const family=choose(row.note)
 check(row.id===obs.id&&row.scope===family&&obs.family===family,'id or family mismatch')
 check(row.votes.length===5&&decide(row.note,row.votes).choice===row.choice,'base vote mismatch')
 if(family==='other'){check(obs.views.length===0,'unexpected reading');return null}
 check(obs.views.length===4,'expected two pairs')
 const signed=obs.views.map((v,k)=>{
   check(v.lang===(k<2?'en':'zh')&&v.swapped===Boolean(k%2),'order mismatch')
   check(v.request===sha(JSON.stringify(makePair(row.note,v.lang,v.swapped))),'request mismatch')
   check(['A','B'].includes(v.raw)&&[v.logA,v.logB].every(a=>a===null||(Number.isFinite(a)&&a<=1e-4)),'invalid local output')
   if(v.logA===null||v.logB===null)return null
   check(v.raw===(v.logA>=v.logB?'A':'B')||Math.abs(v.logA-v.logB)<1e-5,'token/log-probability conflict')
   return (v.logA-v.logB)*(v.swapped?-1:1)
 })
 if(signed.includes(null))return null
 const [p,n]=choices[family]
 const votes=row.votes.reduce((sum,v)=>sum+(v===p?1:v===n?-1:0),0)/5
 return [(signed[0]+signed[1])/2,(signed[2]+signed[3])/2,votes]
}
export function collect(base,dir,notes){
 const facts=read(dir+'/run.json')
 for (const [f,k] of [['compare.mjs','runner'],['route.mjs','router'],['pair-questions.mjs','questions'],[notes,'notes']]){
  check(digest(f)===facts[k+'_sha256'],'replicate changed input '+f)
 }
 const original=read(base+'/runtime.json')
 for(const k of ['sha256','revision','harness','runtime','notes_sha256'])check(facts[k]===original[k],'different '+k)
 const rows=read(base+'/decisions.json'),obs=read(dir+'/views.json'),inputs=read(notes)
 check(rows.length&&rows.length===obs.length&&rows.length===inputs.length,'incomplete run')
 check(digest(base+'/decisions.json')===read(base+'/receipt.json').outputs.find(f=>f.name==='decisions.json').sha256,'skill receipt mismatch')
 return rows.map((row,i)=>{
   check(inputs[i].id===row.id&&inputs[i].note===row.note,'note mismatch')
   return {row,x:makeFeatures(row,obs[i]),obs:obs[i]}
 })
}
export function propose(row,x,model){
 const hold=(why,score=null)=>({choice:'ASK',why,score})
 if(row.scope==='other'||caution(row.note))return hold('scope')
 if(!x)return hold('incomplete pair')
 const {weights,mu,sd,offset}=model.fits[row.scope]
 const score=weights.reduce((s,v,i)=>s+v*(x[i]-mu[i])/sd[i],offset)
 if(!Number.isFinite(score)||Math.abs(score)<model.threshold)return hold('weak margin',score)
 const rule=choices[row.scope][score>0?0:1]
 if(veto(row.note,rule))return hold('pin veto',score)
 return {choice:rule,score,why:'candidate'}
}
export function apply(base,dir,notes){
 const model=read('order/coefficients.json')
 const caps=read('evidence/hardware.json').captures
 const rows=collect(base,dir,notes).map(({row,x,obs})=>{
   const out=propose(row,x,model)
   const checkPin=out.choice==='ASK'?null:caps[0].tests.find(t=>t.rule===out.choice)
   if(out.choice!=='ASK')check(checkPin?.pin,'no measured test')
   return {id:row.id,scope:row.scope,base:row.choice,...out,ms:row.ms+obs.views.reduce((s,v)=>s+v.ms,0),x,check:checkPin}
 })
 fs.writeFileSync(path.resolve(root,dir,'suggestions.json'),JSON.stringify(rows,null,2)+'\n')
 return rows
}
if (path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
 if(process.argv.length!==5)throw Error('usage: node order-check.mjs BASE_DIR PAIRED_DIR NOTES.json')
 const rows=apply(...process.argv.slice(2))
 console.log('Additional review:',rows.length,'items,',rows.filter(x=>x.choice!=='ASK').length,'suggested checks')
}
