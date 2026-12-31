import {normalize} from './bauplan.mjs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=dirname(fileURLToPath(import.meta.url))
const main=async()=>{
 const [file,...args]=process.argv.slice(2)
 if(!file||file==='--help'){
  console.log('node auftrag.mjs Plan.json [--out folder] [--obj] [--view detail|eye|whole] [--corner 0 --side outside|inside|over]')
  return
 }
 const raw=JSON.parse((await readFile(resolve(file),'utf8')).replace(/^\uFEFF/,''))
 const {spec,span,perimeter}=normalize(raw.plan??raw)
 const result={ok:true,plan:spec,perimeter,span}
 if(args.includes('--out')){
  const dir=args[args.indexOf('--out')+1]
  if(!dir||dir.startsWith('--'))throw Error('Missing output directory')
  const view=args.includes('--view')?args[args.indexOf('--view')+1]:'whole'
  if(!['whole','detail','eye'].includes(view))throw Error('Invalid view')
  const corner=args.includes('--corner')?Number(args[args.indexOf('--corner')+1]):null
  const side=args.includes('--side')?args[args.indexOf('--side')+1]:'outside'
  if(corner!==null&&!(Number.isInteger(corner)&&corner>=0&&corner<spec.points.length))throw Error('Corner outside plan')
  if(!['outside','inside','over'].includes(side)||corner===null&&args.includes('--side'))throw Error('Choose a valid perspective for --corner')
  if(corner!==null&&args.includes('--view'))throw Error('Use either --view or --corner')
  const out=resolve(dir)
  const {chromium}=await import('playwright')
  process.env.TEMP=process.env.TMP=join(here,'tmp')
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu-shader-disk-cache']})
  try{
   const p=await b.newPage({viewport:{width:1632,height:922}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await p.goto(new URL('StoneTerrainStudio.html?studie=plan#wall',import.meta.url).href,{timeout:85000})
   await p.waitForFunction(()=>window.landschaft?.ready()==='yes',null,{timeout:80000})
   await p.evaluate(o=>landschaft.build(o),spec)
   if(corner===null)await p.click('#'+view)
   else await p.evaluate(([i,v])=>landschaft.corner(i,v),[corner,side])
   await p.click('#full')
   result.camera=await p.evaluate(()=>landschaft.viewpoint())
   await p.waitForTimeout(300)
   const frame=await p.locator('main canvas:first-child').screenshot({type:'jpeg',quality:94})
   if(errors.length)throw Error(errors.join(' ').slice(0,320))
   result.stats=await p.evaluate(()=>landschaft.stats())
   await mkdir(out,{recursive:true})
   const save=(f,bytes)=>writeFile(join(out,f),bytes,{flag:'wx'})
   await save('View.jpg',frame)
   await save('Recipe.json',JSON.stringify(await p.evaluate(()=>landschaft.snapshot()),null,2))
   if(args.includes('--obj')){
    const next=p.waitForEvent('download')
    await p.evaluate(()=>document.querySelector('#obj').click())
    const file=await next
    await save('Model.obj',await readFile(await file.path()))
   }
   result.folder=out
  }finally{await b.close()}
 }
 console.log(JSON.stringify(result))
}
main().catch(e=>{console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=1})
