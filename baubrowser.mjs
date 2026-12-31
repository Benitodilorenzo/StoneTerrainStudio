import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
export async function test(editor,options={}){
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu-shader-disk-cache','--disable-background-timer-throttling']})
 const folder=options.folder||'bilder/Bauplatz'
 await mkdir(folder,{recursive:true})
 const p=await b.newPage({viewport:options.size||{width:1568,height:1003},acceptDownloads:true})
 p.setDefaultTimeout(75000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(String(e.stack).slice(0,1040))})
 p.on('console',m=>{if(['warning','error'].includes(m.type())){if(m.type()==='error')errors.push(m.text());console.error(m.text().slice(0,610))}})
 const wait=async()=>{
  await p.waitForFunction(()=>['yes','error'].includes(document.body?.dataset.ready))
  if(await p.getAttribute('body','data-ready')==='error')throw Error(await p.innerText('#status'))
  await p.waitForTimeout(140)
  if(errors.length)throw Error(errors[0].slice(0,420))
 }
 const shot=async(name)=>{await wait();await p.screenshot({path:folder+'/'+name+'.jpg',type:'jpeg',quality:94})}
 const scene=()=>p.evaluate(()=>bauplatz.project())
 const stats=()=>p.evaluate(()=>bauplatz.metrics())
 const at=async(x,y,z)=>{const a=await p.evaluate(q=>bauplatz.projectPoint(q),[x,y,z]),box=await p.locator('#stage').boundingBox();return [a[0]+box.x,a[1]+box.y]}
 const drag=async(a,b,steps=9)=>{await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps});await p.mouse.up();await wait()}
 try{
  if(options.start)await options.start(p)
  else await p.goto(new URL('Bauplatz.html',import.meta.url).href,{timeout:85000})
  await wait()
  await editor({p,shot,wait,stats,scene,at,drag,folder})
  assert.equal(errors.length,0)
 }finally{await b.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await test(async({p,shot,stats,wait})=>{
 await shot('Courtyard')
 console.log(await p.innerText('#backend'),(await stats()).items.map(a=>[a.id,a.triangles,a.full]))
 await p.click('[data-cam="plan"]');await shot('Plan')
 await p.click('[data-cam="stand"]');await shot('Eye level')
 await p.click('[data-cam="orbit"]')
 await p.setViewportSize({width:1366,height:768});await shot('Laptop')
 await p.setViewportSize({width:390,height:844});await shot('Mobile')
 await p.click('#prefs');await shot('MobileField')
})
