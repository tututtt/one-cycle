// Rebuild the proposal from the raw Spark replies. Never load the answer key here.
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {choose,request,decode,decide} from './route.mjs'
const ROOT=path.dirname(fileURLToPath(import.meta.url))
process.chdir(ROOT)
const spark=path.resolve(process.env.SPARK_HOME||'../spark')
const core=p=>import(pathToFileURL(path.join(spark,'packages/core/src',p)))
const {StructuredSkillExecutor}=await core('skills/structured-executor.js')
const {deliverableProblem}=await core('policy/delivery-check.js')
const {childEnvironment}=await core('harness/process.js')
const python=execFileSync(process.env.PYTHON||'python',['-c','import sys;print(sys.executable)'],{encoding:'utf8'}).trim()
const dir=path.resolve(process.argv[3]||'evidence')
const filename=process.argv[2]||'data/notes.json'
const read=f=>JSON.parse(fs.readFileSync(f))
const at=f=>path.join(dir,f)
const save=(name,o)=>fs.writeFileSync(at(name),JSON.stringify(o,null,2)+'\n')
const hash=b=>createHash('sha256').update(b).digest('hex')
function requireThat(c,m){if(!c)throw Error(m)}
const notes=read(filename), prompts=read('data/readings.json'),run=read(at('runtime.json')),tr=read(at('trace.json'))
const hardware=read('evidence/hardware.json')
for(const [name,value] of [[filename,run.notes_sha256],['data/readings.json',run.readings_sha256],['reader.mjs',run.runner_sha256],['route.mjs',run.route_sha256]]){
 requireThat(hash(fs.readFileSync(name))===value,'Source has changed: '+name)
}
requireThat(run.harness===execFileSync('git',['-C',spark,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),'Different Harness version')
for(const [name,digest] of Object.entries(hardware.facts.sources)) {
 requireThat(/^[a-z]+\.[sv]+$/.test(name) && hash(fs.readFileSync('rtl/'+name))===digest,'Stale RTL')
}
for(const c of hardware.captures)requireThat(Number.isInteger(c.mode)&&hash(fs.readFileSync('evidence/m'+c.mode+'.vcd'))===c.vcd_sha256,'Capture mismatch')
requireThat(run.wall_ms>0&&tr.length===notes.length*prompts.length,'Incomplete model run')
const first=path.resolve(filename)===path.resolve('data/notes.json')?read('pilot/trace.json'):[]
const pilot=await import('./pilot/route.mjs')
const rows=notes.map(({id,note})=>{
 const replies=prompts.map(p=>{
  const t=tr.filter(v=>v.id===id&&v.reading===p.id)
  requireThat(t.length===1,'Missing/duplicate reply')
  const r=t[0]
  requireThat(hash(JSON.stringify(request(p,note)))===r.request_sha256,'Wrong prompt for '+id)
  requireThat(decode(p,note,r.raw)===r.label,'Changed label for '+id)
  return r
 })
 const votes=replies.map(r=>r.label)
 const trial=first.length?pilot.decide(note,first.filter(x=>x.id===id).map(x=>x.label)).choice:undefined
 return {id,note,pilot:trial,scope:choose(note),votes,raw:replies.map(r=>r.raw),ms:replies.reduce((a,b)=>a+b.ms,0),...decide(note,votes)}
})
save('packet.json',{notes:rows,hardware})
const executor=new StructuredSkillExecutor({directory:path.join(spark,'resources/python')})
const approvals=[]
const opts={python,directory:dir,baseDirectory:path.resolve('skill'),skill:{id:'one-cycle',executor:'operations.json'},operation:'review',
 parameters:{source:'packet.json',csv:'checks.csv',decisions:'decisions.json',replace:true},
 environment:childEnvironment(),signal:AbortSignal.timeout(50000),
 authorize:async({tool,targets})=>{
   const allowed=tool==='read'?['packet.json']:['checks.csv','decisions.json']
   requireThat(['read','write'].includes(tool)&&targets.length===allowed.length&&targets.every(name=>allowed.some(a=>path.resolve(name)===at(a))),'Unexpected file')
   approvals.push({tool,files:targets.map(t=>path.basename(t))})
 }}
const result=await executor.execute(opts)
const receipt=result.receipt
const trimmed=xs=>xs.map(x=>({name:path.basename(x.path),sha256:x.sha256}))
const problem=deliverableProblem(at('checks.csv'))
requireThat(!problem,problem)
let challenge
const rawPacket=fs.readFileSync(at('packet.json'))
const changed={notes:rows,hardware:structuredClone(hardware)}
changed.hardware.captures[0].rows[6].in_ready='x'
const before=hash(fs.readFileSync(at('checks.csv')))
try{
 save('packet.json',changed)
 await executor.execute(opts)
} catch(e) {
 if(!e.message.includes('X/Z on the measured pin'))throw e
 challenge='rejected unknown bit'
} finally {fs.writeFileSync(at('packet.json'),rawPacket)}
requireThat(challenge&&before===hash(fs.readFileSync(at('checks.csv'))),'Fault injection escaped')
const recovered=await executor.execute(opts)
requireThat(before===hash(fs.readFileSync(at('checks.csv')))&&!deliverableProblem(at('checks.csv')),'Recovery mismatch')
save('receipt.json',{harness:run.harness,python:execFileSync(python,['-V'],{encoding:'utf8'}).trim(),tool:'StructuredSkillExecutor',
 operation:receipt.operation,inputs:trimmed(receipt.inputs),outputs:trimmed(receipt.outputs),executor:trimmed(receipt.executor),
 approvals,deliveryCheck:'checks.csv accepted',injection:{mode:0,t:65,pin:'in_ready',challenge,recoveredSameCSV:true},
 rows:recovered.result.count,compared:result.result.compared,held:result.result.held})
console.log('Skill receipt',result.result.count,'rows,',result.result.held,'held;',challenge,', restored CSV verified')
