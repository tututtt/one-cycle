// The runner sees text, never the scoring key, RTL parameters, or simulation.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import os from 'node:os'
const root=path.dirname(fileURLToPath(import.meta.url))
process.chdir(root)
const spark=path.resolve(process.env.SPARK_HOME||'../spark')
const weights=path.resolve(process.env.SPARK_GGUF||'../model/Spark-X2.6-1.7B-Q4_K_M.gguf')
const modelId='XHToken/Spark-X2.6-1.7B-GGUF'
const revision='547ea7e236a6021ff027eab8e393f1bc38b6de81'
const sdk='241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6'
const sha=b=>createHash('sha256').update(b).digest('hex')
const shaFile=async file=>{const h=createHash('sha256');for await(const block of fs.createReadStream(file))h.update(block);return h.digest('hex')}
const actual=await shaFile(weights)
if(actual!=='7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7') throw Error('Weight checksum mismatch')
const git=execFileSync('git',['-C',spark,'rev-parse','HEAD'],{encoding:'utf8'}).trim()
if(git!==sdk)throw Error('Use pinned SparkACEHarness revision '+sdk)
const {LlamaRuntime}=await import(pathToFileURL(path.join(spark,'packages/core/src/model/llama-runtime.js')))
const pin=JSON.parse(fs.readFileSync(path.join(spark,'resources/local-model/runtime.json')))
const target=process.platform+'-'+process.arch
const opts={device:'none',gpuLayers:0,threads:8,contextWindow:4096,outputTokenLimit:64,idleSeconds:120}
const input=process.argv[2]||'data/notes.json'
const folder=path.resolve(process.argv[3]||'local/compare')
fs.mkdirSync(folder,{recursive:true})
const notes=JSON.parse(fs.readFileSync(input,'utf8'))
if(!notes.length||new Set(notes.map(a=>a.id)).size!==notes.length||notes.some(a=>!/^[A-Za-z0-9_-]{1,48}$/.test(a.id)||typeof a.note!=='string'||a.note.length>500||!a.note.trim()))throw Error('Expected unique id + note, up to 500 characters')
const priv=fs.mkdtempSync(path.join(os.tmpdir(),'onecycle-'))
const runtime=new LlamaRuntime({directory:path.join(spark,'resources/local-model/runtime',target),root:priv,pin})
import {choose} from './route.mjs'
import {makePair} from './pair-questions.mjs'
const options={temperature:0,seed:42,max_tokens:1,logprobs:true,top_logprobs:20,stream:false,cache_prompt:true,reasoning_effort:'none',chat_template_kwargs:{enable_thinking:false},grammar:'root ::= [AB]'}
const info={modelId,revision,sha256:actual,harness:git,runtime:pin.targets[target].commit||pin.commit,backend:'SparkACEHarness LlamaRuntime',cpu:os.cpus()[0].model,os:os.platform()+' '+os.release(),node:process.version,settings:opts,options,notes_sha256:await shaFile(input),questions_sha256:await shaFile('pair-questions.mjs'),runner_sha256:await shaFile('compare.mjs'),router_sha256:await shaFile('route.mjs')}
const start=performance.now()
const save=(f,d)=>fs.writeFileSync(path.join(folder,f),JSON.stringify(d,null,2)+'\n')
try {
 const rt=await runtime.start({model:{id:modelId},filename:weights,settings:opts,cacheRamMiB:256,signal:AbortSignal.timeout(120000)})
 if(!rt.baseURL.startsWith('http://127.0.0.1:'))throw Error('Local runtime required')
 info.startup_ms=Math.round(performance.now()-start)
 const traces=[]
 for(const row of notes){
  const family=choose(row.note),views=[]
  if(family!=='other') for (const lang of ['en','zh']) for(const swapped of [false,true]){
   const messages=makePair(row.note,lang,swapped)
   const t=performance.now()
   const res=await fetch(rt.baseURL+'/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+rt.token},body:JSON.stringify({...options,model:modelId,messages}),signal:AbortSignal.timeout(90000)})
   if(!res.ok)throw Error('Local HTTP '+res.status)
   const d=await res.json()
   const x=d.choices[0],ms=Math.round(performance.now()-t)
   const top=x.logprobs?.content?.[0]?.top_logprobs??[]
   const lp=s=>top.find(w=>w.token===s)?.logprob??null
   const raw=x.message.content
   if(!['A','B'].includes(raw)) throw Error('Missing answer '+row.id)
   views.push({lang,swapped,raw,logA:lp('A'),logB:lp('B'),ms,request:sha(JSON.stringify(messages)),tokens:d.usage.prompt_tokens})
  }
  traces.push({id:row.id,family,views})
  console.log(row.id,family,views.map(v=>v.raw).join(''))
  if(traces.length%8===0)save('views.json',traces)
 }
 info.wall_ms=Math.round(performance.now()-start)
 save('views.json',traces);save('run.json',info)
}finally{await runtime.stop();fs.rmSync(priv,{recursive:true,force:true})}
