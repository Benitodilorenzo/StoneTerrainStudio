#!/usr/bin/env node
import {catalogue,prepare,describe} from './laborauftrag.mjs'
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=dirname(fileURLToPath(import.meta.url))
const json=v=>JSON.stringify(v,null,2)
const check=(v,msg)=>{if(!v)throw Error(msg)}
const any=async file=>{try{await stat(file);return true}catch(e){if(e.code==='ENOENT')return false;throw e}}
async function renderJob(q,out,flags,base){
 const {target,model,view,samples,images,splash}=q
 const rock=target==='rock',site=target==='site',nature=target==='nature',id=flags.id||view.id||model.items?.[0]?.id
 check(!flags.native||rock,'FOREST export requires a single rock.')
 check(!flags.obj||!rock,'Use --native for a single rock.')
 check(!flags.atlas||rock||site||model.mode==='wall'&&!model.batch,'Turntable views require one rock or structure.')
 check(!site||!flags.atlas&&!flags.id&&view.mode!=='viewSize'||model.items.some(x=>x.id===id),'No matching object ID for export.')
 const files=['Recipe.json','View.jpg','Metrics.json']
 if(flags.obj)files.push('Model.obj')
 if(flags.atlas)files.push(rock?'Views-121.zip':'Views-144.zip')
 if(flags.native)files.push('Rock.forest')
 for(const name of files)check(!await any(join(out,name)),name+' already exists. Choose another output folder.')
 process.env.TEMP=process.env.TMP=join(here,'tmp')
 await mkdir(process.env.TEMP,{recursive:true})
 const {chromium}=await import('playwright')
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu-shader-disk-cache','--disable-background-timer-throttling']})
 try{
  const p=await b.newPage({viewport:{width:flags.width,height:flags.height},acceptDownloads:true})
  const errors=[]
  p.setDefaultTimeout(128000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const ready=async()=>{
   await p.waitForFunction(()=>['yes','error'].includes(document.body?.dataset.ready))
   if(await p.getAttribute('body','data-ready')==='error')throw Error(await p.locator('#status,#state,#msg').first().innerText())
   check(!errors.length,errors.join(' ').slice(0,480))
  }
  const url=rock?'#test':site?'#hof':'?studie='+model.style+'#'+model.mode
  await p.goto(new URL('StoneTerrainStudio.html'+url,import.meta.url).href)
  await ready()
  await p.evaluate(async ({model,rock,site})=>{
   if(rock)await lab.restore(model)
   else if(!site)landschaft.restore(model)
  },{model,rock,site})
  await ready()
  for(const entry of images||[]){
   const local=resolve(base,entry.file)
   check(/\.(png|jpe?g|webp)$/i.test(local)&&(await stat(local)).size<=12582912,'Use a PNG, WebP or JPEG mask up to 12 MiB.')
   const encoded=(await readFile(local)).toString('base64')
   await p.evaluate(async({data,i,neg})=>landschaft.mask(i,new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))]),neg),{data:encoded,i:entry.index,neg:entry.negative===true})
   await ready()
  }
  if(!flags.ui){
   await p.addStyleTag({content:'html,body{display:block!important;overflow:hidden!important}body > :not(main),main > :not(canvas){display:none!important}main#stage,main#lab{display:block!important;position:absolute!important;inset:0!important;width:100vw!important;height:100vh!important;padding:0!important;margin:0!important;max-width:none!important}main > canvas{width:100%!important;height:100%!important}'})
   await p.waitForTimeout(140)
  }
  await p.evaluate(async({rock,site,id,view:v,atlas,splash,siteModel})=>{
   const mode=v.mode
   if(rock){
    if(mode==='distance'||atlas||v.metres>=18||['detail','depth','card'].includes(v.lod))await lab.bake()
    if(mode==='metres')lab.metres(v.metres,v.az)
    else document.getElementById(mode||'whole').click()
    if(v.lod!=null)lab.lod(v.lod)
    for(const a of splash||[])lab.splash(...a)
   }else if(site){
    // Resolve the camera once, after viewport resizing, exactly as the
    // interactive importer does. 'stand' must point at the selected house.
    await bauplatz.execute({target:'site',base:siteModel,view:{...v,id}})
    if(atlas)await bauplatz.atlas(id)
   }else{
    if(v.lod!=null){
     if(![-2,-1,0,1,2,3].includes(v.lod))throw Error('Invalid detail level.')
     document.querySelector('#detailLevel').value=String(v.lod)
    }
    if(atlas||mode==='far'||v.lod===-2)await landschaft.atlas()
    if(mode==='camera')landschaft.camera(v.eye,v.target)
    else if(mode==='corner')landschaft.corner(v.index??0,v.side||'outside')
    else if(mode==='far')landschaft.far(v.px??100,v.az,v.alt)
    else document.getElementById(mode||'whole').click()
   }
  },{rock,site,id,view,atlas:flags.atlas,splash,siteModel:site?model:null})
  if(site&&view.mode==='plan')await p.addStyleTag({content:'#stage #lines{display:block!important}'})
  await ready()
  await p.waitForTimeout(275)
  const result=await p.evaluate(({rock,site,samples})=>{
   if(rock)return {recipe:lab.snapshot(),stats:lab.stats(),webgpu:lab.captureState()}
   if(site)return {recipe:bauplatz.project(),stats:bauplatz.metrics(),webgpu:document.getElementById('backend').textContent==='WebGPU',samples:samples?.map(([x,z])=>({x,z,...bauplatz.sample(x,z)}))}
   return {recipe:landschaft.snapshot(),stats:landschaft.stats(),webgpu:document.getElementById('meter').textContent.includes('WebGPU'),camera:landschaft.viewpoint(),contact:landschaft.contact()}
  },{rock,site,samples})
  const photo=await p.screenshot({type:'jpeg',quality:95})
  const downloads=[]
  for(const name of files.slice(3)){
   const pending=p.waitForEvent('download')
   await p.evaluate(async ({name,rock,site,id,single,high})=>{
    if(name==='Rock.forest'){document.getElementById('allDetail').checked=high;document.getElementById('native').click();return}
    if(name.endsWith('.zip')&&rock){document.getElementById('atlas').click();return}
    if(name.endsWith('.obj')&&!site){document.getElementById('obj').click();return}
    const data=name.endsWith('.zip')?site?await bauplatz.atlasZip(id):await landschaft.atlasZip():bauplatz.obj(single?{id}:undefined)
    const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(data);a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),12000)
   },{name,rock,site,id,single:!!flags.id,high:flags.native==='full'})
   const file=await pending
   const path=await file.path()
   check(path&&(await stat(path)).size>64,'Empty file '+name)
   downloads.push({name,path})
  }
  check(!errors.length,errors.join(' ').slice(0,420))
  const {recipe:doc,...evidence}=result
  await mkdir(out,{recursive:true})
  const save=(name,data)=>writeFile(join(out,name),data,{flag:'wx'})
  await save('Recipe.json',json(doc));await save('Metrics.json',json(evidence));await save('View.jpg',photo)
  for(const f of downloads)await save(f.name,await readFile(f.path))
  return {ok:true,target,out,files,webgpu:result.webgpu,samples:result.samples,stats:result.stats}
 }finally{await b.close()}
}
export async function execute(args){
 const [src,...opts]=args
 if(!src||src==='--help')return {usage:['node werkzeug.mjs catalog','node werkzeug.mjs describe cliff coast','node werkzeug.mjs Job.json [--out folder] [--obj] [--atlas] [--id ID] [--native compact|full] [--ui] [--width 1480 --height 864]','node werkzeug.mjs -  (JSON via stdin)']}
 if(['catalog','katalog'].includes(src))return catalogue()
 if(['describe','beschreibe'].includes(src))return describe(...opts)
 const flags={width:1480,height:864}
 for(let i=0;i<opts.length;i++){
  const arg=opts[i]
  check(arg.startsWith('--'),'Start options with --.')
  const name=arg.slice(2)
  if(['ui','obj','atlas'].includes(name))flags[name]=true
  else{
   check(['width','height','id','out','native'].includes(name)&&opts[i+1]&&!opts[i+1].startsWith('--'),'Check option or value '+arg)
   flags[name]=opts[++i]
  }
 }
 if(flags.native)check(['compact','full'].includes(flags.native),'--native compact or full')
 for(const k of ['width','height']){flags[k]=Number(flags[k]);check(Number.isInteger(flags[k])&&flags[k]>=280&&flags[k]<=4096,k+' from 280 to 4096')}
 const file=src==='-'?null:resolve(src)
 let source=''
 if(file)source=await readFile(file,'utf8')
 else {process.stdin.setEncoding('utf8');for await(const text of process.stdin)source+=text}
 const input=JSON.parse(source.replace(/^\uFEFF/,''))
 const q=prepare(input)
 if(!flags.out){
  check(!flags.native&&!flags.obj&&!flags.atlas&&!flags.id,'Specify --out folder to write files.')
  return {ok:true,...q}
 }
 return renderJob(q,resolve(flags.out),flags,file?dirname(file):process.cwd())
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))execute(process.argv.slice(2)).then(o=>console.log(JSON.stringify(o))).catch(e=>{console.error(JSON.stringify({ok:false,error:String(e.message).slice(0,850)}));process.exitCode=1})
