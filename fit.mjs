// Three tiny ridge regressions on the original examples only. No weight fine-tuning.
import {collect} from './order-check.mjs'
import {choices} from './pair-questions.mjs'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const rows=collect('evidence','order/original','data/notes.json')
const key=JSON.parse(fs.readFileSync('data/key.json'))
const fit={threshold:0.2,ridge:10,training:'original 72, only the 60 single-rule notes',fits:{}}
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length
const idx=[0,1,2]
for(const family of Object.keys(choices)){
 const [pos,neg]=choices[family]
 const tr=rows.filter(({row})=>row.scope===family&&key[row.id].label!=='ASK')
 if(tr.length!==20||tr.some(({x,row})=>!x||![pos,neg].includes(key[row.id].label)))throw Error('unexpected calibration set')
 const y=tr.map(({row})=>key[row.id].label===pos?1:-1), offset=avg(y)
 const mu=idx.map(i=>avg(tr.map(t=>t.x[i])))
 const sd=idx.map(i=>Math.max(.1,Math.sqrt(avg(tr.map(t=>(t.x[i]-mu[i])**2)))))
 const z=tr.map(({x})=>idx.map(i=>(x[i]-mu[i])/sd[i]))
 const a=idx.map(i=>idx.map(j=>z.reduce((s,r)=>s+r[i]*r[j],0)+(i===j?fit.ridge:0)).concat(z.reduce((s,r,k)=>s+r[i]*(y[k]-offset),0)))
 for(const i of idx){
   const p=a[i][i]
   if(p<1e-8)throw Error('bad pivot')
   a[i]=a[i].map(t=>t/p)
   for(const j of idx)if(j!==i)a[j]=a[j].map((t,h)=>t-a[j][i]*a[i][h])
 }
 fit.fits[family]={mu,sd,offset,weights:a.map(r=>r[3])}
}
fs.writeFileSync('order/coefficients.json',JSON.stringify(fit,null,2)+'\n')
console.log('Fitted only the original, decidable notes')
