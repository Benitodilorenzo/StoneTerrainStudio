import {workshop} from './werkstatt.mjs'
import {preset,soilChanges,terrainObject,rockFormat,natureFormat} from './naturplan.mjs'
import html from './hof.html'
import {prepare,catalogue} from './laborauftrag.mjs'
import {examples,courtyard} from './musterhof.mjs'
import anger from './Beispiel-Anger.json'
import {buildScene} from './bauszene.mjs'
import {initial,empty,alter,validate,validatePlan,clone,mm,template,templates,nextId,footprint,world,extent,title,version} from './hofplan.mjs'
import {inspector,editNumber,displayRange,initIcons,$,esc} from './bau-ui.mjs'
import {gestures} from './baugesten.mjs'
import {soils} from './boden.mjs'
import {labels} from './sorten.mjs'
document.querySelectorAll('head style').forEach(x=>x.remove())
document.body.innerHTML=html;document.documentElement.lang='en'
document.title='Stone & Terrain Studio · Site';initIcons()
const family={house:'fachhaus',wall:'flussmauer',well:'well'}
const u={damageKind:'erase',damageRadius:.69,force:.64,selected:'stube',tool:'select',slot:0,lock:-1,template:'fachhaus',draw:'quick',snap:false,brush:'raise',bank:true,radius:1.75,stride:.625,power:.57,opening:null}
const small=matchMedia('(max-width:940px)')
const design=new URLSearchParams(location.search).get('entwurf'),showAnger=design==='anger'
const welcome=!location.hash&&!design
const starter=courtyard('reet')
starter.view={...starter.view,eye:[10.6,8.35,21.8],target:[-.2,1.65,.72]}
starter.base=alter(starter.base,[
 {op:'place',id:'findling',preset:'granite',x:5.82,z:.91,yaw:25,sink:.24},
 {op:'place',id:'platte',preset:'sandstone',x:6.52,z:1.75,yaw:-31,scale:.62,sink:.18}
])
const example=welcome?starter:Object.hasOwn(examples,design)?courtyard(design):null
let s,g,doc=example?.base??(showAnger?validate(anger):initial()),busy=true,hintTimer,saved=null
u.selected=doc.items[0]?.id
const model=()=>doc,find=()=>doc.items.find(o=>o.id===u.selected)
const panel=$('fields'),aside=panel.parentNode,undo=[],redo=[]
let studio,legacyCam=''
function tip(t,error=false,ms=3700){
 clearTimeout(hintTimer)
 const b=$('status');b.textContent=t;b.hidden=!t;b.classList.toggle('error',error)
 if(t&&ms)hintTimer=setTimeout(()=>{b.hidden=true},ms)
}
const numbers=n=>n.toLocaleString('en-US')
function redraw(){
 g?.draw()
 const mode=s.mode()
 $('walk').hidden=mode!=='stand'
 $('where').hidden=!u.where
 const hints=$('hints')
 const line=u.where?'Choose a position and drag to aim. Esc cancels.':mode==='stand'?
  'Right drag　 Look around　　　 Scroll　 Walk　　　 Shift + scroll　 Sidestep':
  mode==='plan'&&!u.opening&&u.tool==='select'?'Points　 Reshape　　　 Curved arrow　 Rotate　　　 Right drag　 Pan':hints.title
 if(hints.textContent!==line)hints.textContent=line
 if(legacyCam!==mode){
  document.querySelectorAll('[data-cam]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.cam)))
  legacyCam=mode
 }
 const cost=$('cost')
 if(cost?.closest('details').open){
  const a=s.metrics(),o=a.items.find(o=>o.id===u.selected)
  if(o&&o.view){
   const v=o.view
   cost.textContent=mode==='plan'?'2D plan':numbers(o.triangles)+' of '+numbers(o.full)+' triangles on object. '+numbers(o.extras)+' for the border.'
   const button=panel.querySelector('[data-act="atlas"]')
   button.disabled=v.pending
   button.textContent=v.atlas?'144 views as ZIP':v.pending?'Generating '+v.progress+' of 144':'Generate 144 views'
   $('atlas').textContent=v.status||((mode==='plan'?'':v.distance.toFixed(1)+' m · '+Math.round(v.extent)+' px · ')+(v.state==='mesh'?'Geometry':v.state==='bridge'?'Transition':'Image '+(v.direction+1))+(v.atlas?' · '+(v.atlas.byteSize/1048576).toFixed(1)+' MiB':''))
  }
 }
}
function fields(fresh=false){
 const parts=fresh?[]:[...panel.querySelectorAll('details[open]')].map(e=>e.dataset.part)
 const pos=fresh?0:aside.scrollTop
 $('sceneCount').textContent=doc.items.length
 $('clearSite').disabled=JSON.stringify(doc)===JSON.stringify(empty())
 $('project').dataset.dirty=String(saved!==null&&saved!==JSON.stringify(doc))
 $('project').title=$('project').dataset.dirty==='true'?'Unsaved changes · Project menu':'Project and files'
 $('projectname').textContent=doc.name;$('rename').value=doc.name
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;$('partSave').disabled=!find()
 document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===u.tool)))
 panel.innerHTML=inspector(doc,u)
 panel.querySelectorAll('details').forEach(e=>{
  e.open=parts.includes(e.dataset.part)
  e.addEventListener('toggle',redraw)
 })
 aside.scrollTop=pos
 let hint=u.opening==='move'?'Drag handle　 Move opening　　　 Esc　 Cancel':u.opening?'Click a wall       Esc  Cancel':u.tool==='select'&&!find()?
  'Choose a tool  ·  Click to place  ·  Right-drag to orbit':u.tool==='select'&&(find()?.plan.recipe||find()?.plan.kind==='well')?
  'Drag to move  ·  Curved arrow to rotate  ·  F to focus  ·  Enter for workshop':u.tool==='select'?
  'Drag corners to reshape  ·  Curved arrow to rotate  ·  Right-drag for camera':
  u.tool==='ruin'?(u.damageKind==='push'?'Click　 Push':'Drag　 Erase')+'　　　 Right drag　 Camera　　　 Esc　 Select':
  u.tool==='tracks'||u.tool==='ground'?'Drag　 Paint　　　 Right drag　 Camera　　　 Scroll　 Zoom':
  u.draw==='poly'?'Place corners　　　 Double-click　 Finish　　　 Esc　 Cancel':u.draw==='quick'?'Drag　 Draw　　　 Click　 Preset　　　 Esc　 Cancel':'Click　 Place preset　　　 Esc　 Cancel'
 $('hints').textContent=hint
 $('hints').title=hint.replace(/　{2,}/g,'    ·    ').replace(/　/g,' ')
 $('brief').textContent=u.opening==='move'?'Drag the handle along the wall':u.opening?'Tap a wall':
  u.tool==='ruin'?(u.damageKind==='push'?'Tap the break point':'Mark an area and release'):u.tool==='select'?'Drag to move':u.tool==='tracks'||u.tool==='ground'?'Drag to paint':
  u.draw==='poly'?'Place corners · Double-tap to finish':u.draw==='quick'?'Drag or tap a preset':'Tap to place'
 redraw()
}
function sheet(show){document.body.classList.toggle('inspect',!!show&&small.matches)}
function choose(id){
 if(u.selected===id&&u.tool==='select')return
 u.selected=id;u.tool='select';u.slot=0;u.opening=null;fields(true)
}
function tool(k,open=true){
 if(busy)return
 g?.cancel()
 if(u.where){u.where=false;s.swap('stand')}
 u.tool=k;u.opening=null;u.slot=0
 if(k==='nature'){
  u.pendingPlan=preset('granite');u.asset='granite';u.draw='ready'
 }
 if(k in family){u.template=family[k];u.draw=k==='well'?'ready':'quick'}
 if(k==='ruin'&&s.mode()==='plan')s.swap('orbit')
 if(k==='ground')u.brush='raise'
 if(k==='tracks')u.brush='foot'
 sheet(open&&k!=='select');fields(true)
}
function busyState(flag){
 busy=flag
 document.body.dataset.ready=flag?'loading':'yes';aside.inert=flag
 if(flag)tip('Terrain and structures …',false,0);else tip('')
}
async function commit(data,flags={}){
 if(busy)throw Error('The previous design is still loading.')
 const next=validate(data)
 busyState(true)
 try{
  await s.install(next)
  if(flags.history==='undo'){redo.push(doc);undo.pop()}
  else if(flags.history==='redo'){undo.push(doc);redo.pop()}
  else if(!flags.preview&&JSON.stringify(doc)!==JSON.stringify(next)){
   undo.push(doc);if(undo.length>48)undo.shift()
   redo.length=0
  }
  doc=next
  if('select' in flags){u.selected=flags.select;u.tool='select';u.opening=null;u.slot=0;g?.clear();sheet(false)}
  if(u.selected&&!find()){u.selected=null;u.slot=0}
  if(flags.restore){
   const v=flags.view??{}
   u.lock=v.lod??-1
   s.lock(u.lock);s.reset()
   if(v.mode==='camera')s.positionCamera(v.eye,v.target)
   else if(v.mode==='viewSize')s.viewSize(v.id??u.selected,v.px??100,v.az??21,v.alt??10)
   else if(v.mode==='stand'&&find())s.selectedCamera(find(),'stand')
   else if(v.mode)s.swap(v.mode)
   saved=JSON.stringify(doc)
  }
  fields('select' in flags);s.render()
  return clone(doc)
 }finally{busyState(false)}
}
async function complete(){if(!busy)return commit(doc,{preview:true})}
async function safe(job){
 try{await job();return true}
 catch(e){
  if(!busy){
   try{await complete()}catch(why){console.error(why)}
   fields()
  }
  tip(e.message,true,6000)
  return false
 }
}
function run(action,id){
 return safe(()=>commit(alter(doc,action),id?{select:id}:{}))
}
function back(reverse=false){
 if(busy)return
 if(!reverse&&g.back())return
 const previous=(reverse?redo:undo).at(-1)
 if(previous)safe(()=>commit(previous,{history:reverse?'redo':'undo'}))
}
function save(name,object){
 const url=URL.createObjectURL(new Blob([JSON.stringify(object,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download=(name.replace(/[^\p{L}\p{N}\p{M} _-]+/gu,'')||'Site')+'.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(url),12500)
}
function modal(title,message,ok='Close',job=null){
 $('modal').querySelector('h2').textContent=title
 $('message').replaceChildren(...message.map(text=>{const el=document.createElement('p');el.textContent=text;return el}))
 $('cancel').hidden=!job
 $('confirm').textContent=ok
 $('confirm').onclick=()=>{$('modal').close();job?.()}
 $('cancel').onclick=()=>$('modal').close()
 $('modal').showModal()
}
function siteJob(data){
 const q=prepare(data)
 if(q.target!=='site')throw Error('Open a site or site job.')
 return q
}
async function executeJob(data){
 const {model,view,samples}=siteJob(data)
 const id=view.id??model.items[0]?.id??null
 await commit(model,{select:id,restore:true,view})
 if(view.mode==='viewSize'||view.lod===-2){
  await s.remote(id).ensure(true);s.render()
 }
 return {project:clone(doc),metrics:s.metrics(),samples:(samples||[]).map(([x,z])=>({x,z,...window.bauplatz.sample(x,z)}))}
}
function load(data){
 const {model:q,view}=siteJob(data),start=()=>safe(()=>commit(q,{select:view.id??q.items[0]?.id??null,restore:true,view}))
 if(saved!==JSON.stringify(doc))modal('Switch sites?', ['Your changes are unsaved. Use Undo to restore this version.'],'Switch',start)
 else start()
}
function copy(o){
 if(!o)return
 const id=nextId(doc),box=extent(footprint(o.plan).map(p=>world(o,p)))
 const span=[box.size[0]+1.12,box.size[1]+1.12]
 let next
 for(const [a,b] of [[1,0],[0,-1],[-1,0],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]){
  const x=mm(o.x+a*span[0]),z=mm(o.z+b*span[1])
  try{
   const candidate=alter(doc,{op:'add',id,plan:o.plan,x,z,yaw:o.yaw,name:o.name+' · Copy'})
   const pos=[box.center[0]+x-o.x,box.center[1]+z-o.z]
   next=candidate
   if(doc.items.every(v=>{
    const f=extent(footprint(v.plan).map(q=>world(v,q)))
    return pos.some((v,i)=>Math.abs(v-f.center[i])>(f.size[i]+box.size[i])*.5+.32)
   }))break
  }catch{}
 }
 if(!next){tip('No room for a copy. Enlarge the site.',true);return}
 safe(()=>commit(next,{select:id}))
}
function update(k,v){
 if(busy)return
 const o=find(),id=o?.id,p=o?.plan
 if(k.startsWith('recipe.')&&p?.recipe){
  const r={...p.recipe,[k.slice(7)]:v}
  const actions=[{op:'edit',id,patch:{recipe:r}}]
  if(o.name===title(p))actions.push({op:'move',id,name:title({...p,recipe:r})})
  return run(actions)
 }
 if(k==='lod'){u.lock=Number(v);s.lock(u.lock);return}
 if(k==='template'){u.template=v;u.draw='ready';sheet(false)}
 else if(k==='opening'){u.opening=v==='done'?null:v;sheet(false)}
 else if(k==='slot')u.slot=Number(v)
 else if(['damageKind','damageRadius','force','stride','power','radius','draw','snap','brush','bank'].includes(k)){
  if(k==='draw')g.clear()
  if(k==='brush'||k==='draw'||k==='damageKind')sheet(false)
  u[k]=v
 }
 else if(['sx','sz'].includes(k))return run({op:'resize',id,axis:k==='sx'?0:1,value:v})
 else if(['x','z','yaw','name'].includes(k))return run({op:'move',id,[k]:v})
 else if(k.startsWith('ground.')){
  const patch={[k.slice(7)]:v}
  if(k==='ground.style')patch.wet=v==='clay'?.76:v==='snow'?.045:.14
  return run({op:'ground',patch})
 }
 else if(k==='light')return run({op:'set',light:v})
 else if(k.startsWith('hole.')){
  const openings=clone(p.openings),i=Math.min(u.slot,openings.length-1)
  openings[i][k.slice(5)]=v
  return run({op:'edit',id,patch:{openings}})
 }else if(o){
  const patch={[k]:v}
  if(k==='roof'&&v!=='none'&&p.crown!=='plain')patch.crown='plain'
  if(k==='style'&&v==='spring')patch.depth=Math.min(p.depth,.54)
  if(k==='height'&&p.kind!=='well'&&!p.recipe)patch.points=p.points.map(([x,z,h])=>h===undefined?[x,z]:[x,z,mm(clampHeight(h*v/p.height))])
  if(k==='trim'&&v==='frame')patch.shutters=true
  const actions=[{op:'edit',id,patch}]
  if(o.name===title(p)&&['trim','crown','style','bond'].includes(k))actions.push({op:'move',id,name:title({...p,...patch})})
  return run(actions)
 }
 fields()
}
const clampHeight=v=>Math.min(8,Math.max(.58,v))
async function atlasAction(id){
 const obj=s.remote(id)
 if(!obj.info().atlas){
  tip('Generating views in the background.',false,2600)
  const atlas=await obj.ensure()
  if(!atlas)return tip(obj.info().status||'Build canceled.',true)
  tip('144 views ready. You can now save the ZIP.')
  redraw()
  return
 }
 const a=document.createElement('a'),url=URL.createObjectURL(await obj.save())
 a.href=url;a.download='Views-'+id+'.zip';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),12000)
}
function action(a,b){
 if(busy)return
 const o=find(),id=o?.id
 if(a==='asset')return studio.choose(b.dataset.key)
 if(a==='detail'&&o)return studio.open(o.plan,id)
 if(a==='planDetail')return studio.open(template(u.template))
 if(a==='pickNature')return tool('nature')
 if(a==='draft')return studio.open(u.pendingPlan)
 if(a==='soil')return studio.open(null)
 if(a==='atlas')atlasAction(id).catch(e=>tip(e.message,true))
 if(a==='readAtlas')$('readAtlas').click()
 if(a==='far'){s.viewSize(id,101);sheet(false)}
 if(a==='copy')copy(o)
 if(a==='delete'&&o)run({op:'remove',id})
 if(a==='repair'&&o)run({op:'repair',id})
 if(a==='focus'&&o){s.selectedCamera(o);sheet(false)}
 if(a==='go'){choose(b.dataset.id);s.selectedCamera(find());sheet(false)}
 if(a==='roll')update(o?.plan.recipe?'recipe.seed':'seed',Math.floor(Math.random()*991239))
 if(a==='eraseSlot'&&o){
  const i=Math.min(u.slot,o.plan.openings.length-1)
  u.slot=0;update('openings',o.plan.openings.filter((_,k)=>k!==i))
 }
 if(a==='finish')g.finish()
 if(a==='stop')tool('select')
 if(a==='wipe')run({op:'clearBrush'})
 if(a==='plan'){s.swap('plan');sheet(false)}
}
function place(plan,key=''){
 g.cancel();u.where=false;u.selected=null;u.tool='nature';u.pendingPlan=validatePlan(plan)
 u.asset=key;u.draw='ready';u.opening=null;u.slot=0
 sheet(false);fields(true)
 tip(title(u.pendingPlan)+' · Click the terrain to place. Press Esc to cancel.')
}
async function applyStudy(data,id,keepRelief){
 if(id){
  const current=doc.items.find(v=>v.id===id)
  if(!current)throw Error('This object has been removed.')
  const next=clone(doc),o=next.items.find(v=>v.id===id)
  if(o.name===title(o.plan))o.name=title(data)
  o.plan=validatePlan(data)
  await commit(next,{select:id})
  tip('Changes applied to the scene.')
 }else{
  const cmd=soilChanges(data)
  if(keepRelief)delete cmd[0].patch.relief
  await commit(alter(doc,cmd))
  tool('ground',false);tip('Ground profile applied. Brush strokes preserved.')
 }
}
function ui(){
 studio=workshop({model,selected:find,place,focus:id=>{g.cancel();choose(id);s.selectedCamera(find());sheet(false)},apply:applyStudy,busy:()=>busy,tip})
 $('clearSite').onclick=()=>{if(!busy){g.cancel();safe(async()=>{await commit(empty(),{select:null,restore:true});tip('Empty scene · Undo restores the previous design.')})}}
 $('open-start').onclick=()=>{menu(false);load(starter)}
 for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>{if(!b.dataset.dropped)tool(b.dataset.tool)}
 for(const b of document.querySelectorAll('[data-cam]'))b.onclick=()=>{
  const mode=b.dataset.cam
  g.cancel();u.where=false
  if(mode==='stand'&&find())s.selectedCamera(find(),'stand')
  else {if(mode==='plan'&&u.tool==='ruin')tool('select',false);s.swap(mode)}
  s.canvas.focus({preventScroll:true});redraw()
 }
 $('resetView').onclick=()=>{g.cancel();u.where=false;s.reset();redraw()}
 $('putHere').onclick=()=>{
  g.cancel();u.where=true
  s.swap('plan');sheet(false);s.canvas.focus({preventScroll:true});redraw()
 }
 $('stay').onclick=()=>{g.cancel();u.where=false;s.swap('stand');redraw()}
 const walkStep=d=>{s.walk.step(d,0);s.canvas.focus({preventScroll:true})}
 $('walkOn').onclick=()=>walkStep(.58)
 $('walkBack').onclick=()=>walkStep(-.58)
 panel.addEventListener('input',e=>{if(e.target.type==='range')displayRange(e.target)})
 panel.addEventListener('change',e=>{
  try{const el=e.target;if(el.dataset.k)update(el.dataset.k,editNumber(el))}catch(e){tip(e.message,true);fields()}
 })
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.act)action(b.dataset.act,b)
  if(b.dataset.k)update(b.dataset.k,b.value)
 })
 panel.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')e.target.blur()})
 $('undo').onclick=()=>back();$('redo').onclick=()=>back(true)
 $('sheetclose').onclick=()=>sheet(false);$('prefs').onclick=()=>sheet(!document.body.classList.contains('inspect'))
 $('help').onclick=()=>modal('Drawing on the site',[
  'Open Nature for rocks, coasts and freeform shapes. Click the terrain to place a preset. Open its workshop to adjust details. The scene list also finds hidden objects.',
  'Drag a structure to move it. Drag a gold corner to reshape it. Hold Shift to release a right angle and adjust the roof. Drag the curved arrow sideways in 3D or around the house in plan view to rotate. Hold Shift to snap to 15° increments. Double-click to focus.',
  'Select House or Wall and drag on the terrain, or drag the tool onto the site. For a freeform plan, place corners and finish with a double-click or Enter.',
  'Choose a tool under Doors & windows and click a wall. Select Move and drag the opening handle to reposition it. Press Esc to exit.',
  'Right-drag to orbit in 3D or pan in plan view. Middle-drag to pan in 3D. Scroll to zoom. Press F to focus the selection.',
  'At eye level, right-drag to look around. Scroll to walk forward or back. Hold Shift while scrolling to sidestep. Choose position lets you click on the plan and drag to aim.',
  'Choose a gable or pyramid roof for thatch. Roof age controls graying, rain streaks and worn edges. To build a ruin, cut with the eraser or use Push to collapse a wall section.',
  'Facing side only banks soil against the visible side of a wall when raising or lowering terrain. A gold line marks the contact edge. In plan view, the side where your stroke begins determines the bank.',
  'Ctrl Z undoes an edit. Ctrl Y redoes it. Save downloads an editable JSON file. Your design stays on this device.'
 ])
 const menu=open=>{$('projectTools').hidden=!open;$('project').setAttribute('aria-expanded',String(open))}
 $('project').onclick=()=>menu($('projectTools').hidden)
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#project,#projectTools'))menu(false)})
 $('rename').onchange=()=>run({op:'set',name:$('rename').value})
 $('rename').onkeydown=e=>{if(e.key==='Enter'){$('rename').blur();menu(false)}}
 $('new').onclick=()=>{menu(false);load(empty())}
 $('sample').onclick=()=>{menu(false);load(initial())}
 for(const name of Object.keys(examples))$('open-'+name).onclick=()=>{menu(false);load(courtyard(name))}
 $('save').onclick=()=>{save(doc.name,doc);saved=JSON.stringify(doc);fields();tip('Scene file ready to download.')}
 $('open').onclick=()=>$('reader').click()
 $('objectFile').onclick=()=>{menu(false);$('reader').click()}
 $('partSave').onclick=()=>{menu(false);if(find())save(find().name,find().plan.recipe??find().plan)}
 $('siteObj').onclick=()=>{
  menu(false)
  const a=document.createElement('a'),url=URL.createObjectURL(s.obj())
  a.href=url;a.download='Site.obj';a.click();setTimeout(()=>URL.revokeObjectURL(url),12000)
 }
 $('toAtelier').onclick=()=>{menu(false);tool('nature')}
 $('readAtlas').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  try{
   if(f.size>80000000)throw Error('Atlas file too large.')
   const a=s.readArchive(new Uint8Array(await f.arrayBuffer()))
   s.remote(u.selected).install(a);tip('Loaded 144 views.');redraw()
  }catch(e){tip(e.message,true)}
 }
 $('reader').onchange=async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  try{
   if(f.size>32000000)throw Error('Open a plan file up to 32 MB.')
   const obj=JSON.parse((await f.text()).replace(/^\uFEFF/,''))
   if(obj.format===version||obj.target==='site'||Array.isArray(obj)||obj.commands)load(obj)
   else if([rockFormat,natureFormat].includes(obj.format)||['rock','nature'].includes(obj.target)){
    const value=prepare(obj).model
    if(value.mode==='ground')modal('Apply ground profile?',['Site size, structures and existing brush strokes will be preserved.'],'Apply',()=>safe(()=>applyStudy(value)))
    else place(terrainObject(value))
   }
   else{
    const plan=validatePlan(obj.plan||obj)
    const id=nextId(doc),[x,z]=s.groundAt(s.canvas.clientWidth*.5,s.canvas.clientHeight*.5)||[0,0]
    run({op:'add',id,plan,x,z},id)
   }
  }catch(e){tip(e.message,true,6700)}
 }
 addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||busy)return
  if(e.key==='Escape'&&u.where){$('stay').click();return}
  if(e.key==='Escape'){g.cancel();tool('select',false);menu(false);return}
  if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||e.key==='Enter'&&e.target.tagName==='BUTTON')return
  const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey
  if(ctrl&&['z','y','s','d','o'].includes(k)){
   e.preventDefault()
   if(k==='z'||k==='y')back(k==='y'||e.shiftKey)
   if(k==='s')$('save').click()
   if(k==='d')copy(find())
   if(k==='o')$('open').click()
  }else if(k==='enter'&&u.tool==='select'&&find()){e.preventDefault();studio.open(find().plan,u.selected)}
  else if(k==='enter'&&u.draw==='poly'&&u.tool!=='select')g.finish()
  else if(k==='delete'&&u.tool==='select')action('delete')
  else if(k==='f'&&!ctrl)action('focus')
 })
}
async function start(){
 s=await buildScene($('stage'),redraw)
 g=gestures({ui:u,model,scene:s,find,busy:()=>busy,run,choose,resetTool:tool,complete,tip})
 await s.install(doc)
 if(welcome){
  const k=Math.max(1,1.24*s.canvas.clientHeight/s.canvas.clientWidth),{eye,target}=starter.view
  s.positionCamera(eye.map((v,i)=>target[i]+(v-target[i])*k),target)
 }
 else if(example&&s.canvas.clientWidth>s.canvas.clientHeight)s.positionCamera(example.view.eye,example.view.target)
 if(showAnger&&s.canvas.clientWidth>s.canvas.clientHeight)s.positionCamera([-12.5,7.15,16.7],[.27,1.66,.2])
 ui();fields(true);g.draw();saved=JSON.stringify(doc)
 window.bauplatz={
  format:version,project:()=>clone(doc),validate,load:plan=>commit(plan,{select:plan.items?.[0]?.id,restore:true}),
  execute:executeJob,prepare:siteJob,catalogue,
  obj:s.obj,apply:cmd=>commit(alter(doc,cmd)),empty,templates:()=>clone(templates),template,
  ready:()=>!busy,select:id=>{if(!doc.items.some(o=>o.id===id))throw Error('Unknown ID.');choose(id)},
  metrics:()=>s.metrics(),sample:(x,z)=>{
   const a=s.sample(x,z)
   return {...a,rawCover:a.cover,mud:Math.min(1,Math.max(0,-a.cover)),cover:Math.max(0,a.cover),compression:a.compression??0,pooling:a.pooling??0}
  },projectPoint:s.point,groundAt:s.groundAt,
  view:name=>s.swap(name),viewpoint:()=>s.walk.state(),camera:s.positionCamera,lock:v=>{if(![-2,-1,0,1,2,3].includes(v))throw Error('Choose a level from -2 to 3.');update('lod',v)},
  viewSize:s.viewSize,atlas:async id=>{const a=s.remote(id);const data=await a.ensure(true);if(!data)throw Error(a.info().status||'Build canceled.');s.render();return a.info()},
  atlasZip:id=>s.remote(id).save(),installAtlas:(id,data)=>s.remote(id).install(s.readArchive(data)),
  capabilities:()=>({format:version,units:'metres',axes:'XZ, Y up, clockwise yaw in degrees',soils:Object.keys(soils),rocks:labels,
   ...catalogue().targets.site,templates}),
 }
 document.getElementById('backend').textContent=s.renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
 busyState(false)
}
start().catch(e=>{document.body.dataset.ready='error';tip(e.message,true,0);console.error(e)})
