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
const folder=path.resolve(process.argv[3]||'evidence')
fs.mkdirSync(folder,{recursive:true})
const notes=JSON.parse(fs.readFileSync(input,'utf8'))
if(!notes.length||new Set(notes.map(a=>a.id)).size!==notes.length||notes.some(a=>!/^[A-Za-z0-9_-]{1,48}$/.test(a.id)||typeof a.note!=='string'||a.note.length>500||!a.note.trim()))throw Error('Expected unique id + note, up to 500 characters')
const priv=fs.mkdtempSync(path.join(os.tmpdir(),'onecycle-'))
const runtime=new LlamaRuntime({directory:path.join(spark,'resources/local-model/runtime',target),root:priv,pin})
import {choose,request,decode} from './route.mjs'
const prompts=JSON.parse(fs.readFileSync('data/readings.json'))
const options={temperature:0,seed:42,max_tokens:24,stream:false,cache_prompt:true,reasoning_effort:'none',chat_template_kwargs:{enable_thinking:false}}
const facts={modelId,revision,sha256:actual,filename:path.basename(weights),harness:sdk,runtime:pin.targets[target].commit||pin.commit,backend:'SparkACEHarness LlamaRuntime',platform:[os.platform(),os.release(),os.arch()],cpu:os.cpus()[0].model,ramGiB:Math.round(os.totalmem()/2**30),node:process.version,opts,options,notes_sha256:await shaFile(input),readings_sha256:await shaFile('data/readings.json'),runner_sha256:await shaFile('reader.mjs'),route_sha256:await shaFile('route.mjs')}
const started=performance.now()
const save=(name,v)=>fs.writeFileSync(path.join(folder,name),JSON.stringify(v,null,2)+'\n')
try{
 const rt=await runtime.start({model:{id:modelId},filename:weights,settings:opts,cacheRamMiB:256,signal:AbortSignal.timeout(120000)})
 if(!rt.baseURL.startsWith('http://127.0.0.1:'))throw Error('Local inference required')
 facts.startup_ms=Math.round(performance.now()-started)
 facts.device=rt.device
 const trace=[]
 save('runtime.json',facts)
 for(const reading of prompts){
   for(const row of notes){
    const {messages,grammar}=request(reading,row.note)
    const t0=performance.now()
    const res=await fetch(rt.baseURL+'/chat/completions',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+rt.token},body:JSON.stringify({...options,model:modelId,messages,grammar}),signal:AbortSignal.timeout(120000)})
    if(!res.ok)throw Error('Local inference returned '+res.status+' '+(await res.text()).slice(0,240))
    const data=await res.json(),msg=data.choices[0].message
    const raw=msg.content??''
    const label=decode(reading,row.note,raw)
    const rec={id:row.id,reading:reading.id,raw,label,ms:Math.round(performance.now()-t0),input_tokens:data.usage.prompt_tokens,output_tokens:data.usage.completion_tokens,finish:data.choices[0].finish_reason,request_sha256:sha(JSON.stringify({messages,grammar}))}
    trace.push(rec)
    console.log(row.id,reading.id,JSON.stringify(raw),label,rec.ms+'ms')
    save('trace.json',trace)
   }
 }
 facts.wall_ms=Math.round(performance.now()-started)
 save('runtime.json',facts)
}finally{await runtime.stop();fs.rmSync(priv,{recursive:true,force:true})}
