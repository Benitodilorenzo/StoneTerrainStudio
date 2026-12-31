import * as T from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {OBJExporter} from 'three/addons/exporters/OBJExporter.js'
import {recipe,types,make,freeGroup} from './studien.mjs'
import {surroundAtlas,cachePool,readArchive} from './bauatlas.mjs'
import {coastalSky} from './felslicht.mjs'
import {vorlagen,kuesten} from './bauarten.mjs'
import {labels} from './sorten.mjs'
import {contours} from './konturen.mjs'
import {drafts} from './zeichnen.mjs'
import html from './atelier.html'
import {normalize,sampleHouse,sampleWall} from './bauplan.mjs'
document.querySelectorAll('head style').forEach(x=>x.remove())
document.body.innerHTML=html
document.title='Anderswelt · Landscape lab'
const $=id=>document.getElementById(id)
$('openSite').onclick=()=>window.open(new URL('Felslabor.html#hof',location.href),'_blank','noopener')
let presetEye=new URLSearchParams(location.search).get('cam')?.split(',').map(Number)
const dom=$('lab'),scene=new T.Scene(),eye=new T.PerspectiveCamera(36,1,.012,3600)
const key=new T.DirectionalLight(0xffe6bd,3.54),sun=new T.Vector3(),ray=new T.Raycaster()
const render=new T.WebGPURenderer({alpha:true,antialias:true})
const atlasCache=cachePool()
let asking=false,lastPanel=''
const redraw=()=>{
 if(!asking){asking=true;requestAnimationFrame(()=>{asking=false;show()})}
}
const atlasInfo=()=>{
 const v=current?.atlas?.info()
 if(!v)return
 $('bake').textContent=v.atlas?'Save ZIP':v.pending?v.progress+' / 144':'144 views'
 $('bake').disabled=!!v.pending
 const format=v.state==='mesh'?'Geometry':v.state==='bridge'?'Transition '+Math.round(v.blend*100)+' %':'Image '+(v.direction+1)+' / 144'
 const text=v.status||(isFinite(v.extent)?Number(v.distance).toFixed(1)+' m · '+Math.round(v.extent)+' px · '+format+(v.atlas?' · '+(v.atlas.byteSize/1048576).toFixed(1)+' MiB':''):'')
 if($('poseInfo').textContent!==text)$('poseInfo').textContent=text
}
function obtain(){
 if(!current?.atlas)throw Error('Load a single structure first.')
 return current.atlas
}
async function bakeNow(){
 const a=obtain()
 const data=await a.ensure(true)
 if(!data)throw Error(a.info().status||'Build canceled.')
 show()
 return a.info()
}
function farView(pixels=90,az,alt){
 const {origin,side}=obtain().box
 const v=eye.position.clone().sub(controls.target).normalize()
 if(Number.isFinite(az)){
  const a=az*Math.PI/180,t=(alt??10)*Math.PI/180
  v.set(Math.sin(a)*Math.cos(t),Math.sin(t),Math.cos(a)*Math.cos(t))
 }
 controls.target.copy(origin)
 eye.position.copy(origin).addScaledVector(v,side*render.domElement.height/(2*pixels*Math.tan(eye.fov*Math.PI/360)))
 eye.lookAt(origin);eye.updateMatrixWorld();controls.update();show()
 return stats()
}
const states={},families={wall:'Masonry',cliff:'Escarpment',ground:'Natural ground',draw:'Draw rock'}
let controls,current,c,stamps=[],timer,seq=0,building=0,pending=null,active=false,historyTap=null
const edit=drafts({eye,lab:dom,exportFile:save,apply:spec=>{
 c=toRecipe(spec);delete c.stamps;delete c.format;stamps=[]
 fields(false);request(true)
}})
const pad=contours(()=>request(true))
const info=$('state')
const msg=s=>{info.hidden=!s;info.textContent=s}
import {defs,limits,nature,toRecipe} from './rezept.mjs'
const groups={
 wall:[['Wall','width','height','depth','block','bend','rise','roofAge'],['Surface','wear','moss','life','wet','light']],
 cliff:[['Fracture edge','width','height','depth','slope','soft'],['Surface','wear','moss','life','wet','light']],
 ground:[['Ground profile','width','depth','relief','soft','press','path'],['Surface','life','wet','light']],
 draw:[['Dimensions','width','height','depth','soft'],['Surface','wear','moss','wet','light']]
}
function fields(reset=true){
 $('sketch').hidden=!c.plan
 if(c.plan&&reset)edit.show(c.plan)
 if(!c.plan)edit.hide()
 $('selectors').replaceChildren();$('sliders').replaceChildren()
 $('family').textContent=families[c.mode];$('tools').hidden=c.mode!=='draw';$('paint').hidden=c.mode!=='ground'
 $('action').value='camera';controls.enabled=true;render.domElement.style.cursor=''
 for(const btn of document.querySelectorAll('[data-tab]'))btn.setAttribute('aria-pressed',String(btn.dataset.tab===c.mode))
 function choices(title,key,options,fn){
  const l=document.createElement('label')
  l.textContent=title
  const el=document.createElement('select');el.id=key
  for(const [k,v] of Object.entries(options))el.add(new Option(v,k))
  el.value=c.plan?.[key]??c[key]??(['walk','buttress'].includes(key)?'true':key==='brace'?'diagonal':key==='shutters'?'false':'');el.onchange=()=>fn(el.value);l.append(el);$('selectors').append(l)
 }
 if(c.mode!=='draw')choices('Study','style',types[c.mode],v=>activate(c.mode,v))
 if(c.plan||c.style==='coast'){
  const source=c.plan?vorlagen:kuesten
  choices(c.plan?'Building preset · replaces plan':'Coastal profile','profil',{'':'Select preset',...Object.fromEntries(Object.entries(source).map(([k,v])=>[k,v[0]]))},v=>{if(v)template(v)})
 }
 if(c.style==='coast')choices('Formation','formation',{auto:'By rock type',arch:'Sea arch',fold:'Folded ridges',caldera:'Volcanic beds'},v=>{c.formation=v;request(true)})
 if(c.plan){
  choices('Bond','bond',{mixed:'Repaired rubble',field:'Interlocking fieldstone',river:'Rounded river stones',slabs:'Flat slabs',courses:'Coursed masonry'},v=>{c.plan.bond=v;request()})
  choices('Trim','trim',{wood:'Timber beams',stone:'Natural stone',frame:'Timber framing'},v=>{c.plan.trim=v;fields(false);request(true)})
  if(c.plan.trim!=='stone')choices('Shutters','shutters',{false:'None',true:'Open'},v=>{c.plan.shutters=v==='true';request()})
  if(c.plan.trim==='frame')choices('Bracing','brace',{diagonal:'Wall braces',cross:'Cross braces',knee:'Knee braces'},v=>{c.plan.brace=v;request()})
  if(['gable','hip'].includes(c.plan.roof))choices('Roofing','covering',{shingles:'Wood shingles',thatch:'Thatch'},v=>{c.plan.covering=v;request()})
  if(c.plan.roof==='none'){
   const opts={plain:'Open wall top',broken:'Broken wall',battlements:'Battlements'}
   if(c.plan.kind==='house'&&c.plan.points.length===4)try{normalize({...c.plan,crown:'gable'});opts.gable='Stone gable'}catch{}
   choices('Wall top','crown',opts,v=>{c.plan.crown=v;c.crown=v;fields(false);request(true)})
  }
  if(c.plan.crown==='battlements'){
   choices('Wall walk','walk',{true:'With corbels',false:'None'},v=>{c.plan.walk=v==='true';fields(false);request()})
   for(const [key,title,min,max,base] of [['merlon','Merlon height',.44,1.58,.906],['pitch','Merlon spacing',1.32,3.8,2.16],['walkWidth','Walkway width',.47,1.86,1.19]]){
    if(key==='walkWidth'&&c.plan.walk===false)continue
    const l=document.createElement('label'),o=document.createElement('output'),s=document.createElement('input')
    l.textContent=title
    Object.assign(s,{id:key,type:'range',min,max,step:.01,value:c.plan[key]??base})
    const sync=()=>o.textContent=(+s.value).toLocaleString('en-US',{minimumFractionDigits:2})+' m'
    s.oninput=sync;s.onchange=()=>{c.plan[key]=+s.value;request(true)}
    sync();l.append(o,s);$('selectors').append(l)
   }
   choices('Buttresses','buttress',{true:'With buttresses',false:'None'},v=>{c.plan.buttress=v==='true';request()})
  }else if(c.plan.kind==='wall')choices('Capstones','coping',{false:'None',true:'Slanted'},v=>{c.plan.coping=v==='true';request()})
 }
 if(c.mode!=='ground')choices('Rock type','rock',labels,v=>{c.rock=v;request()})
 const row=document.createElement('div')
 row.className='row'
 row.innerHTML='<label>Seed<input id="seed" type="number" min="0" max="2147483647" step="1"></label><button id="new">New variant</button>'
 $('selectors').append(row)
 $('seed').value=c.seed
 $('seed').onchange=()=>{c.seed=Math.max(0,Math.min(2147483647,Math.round(+$('seed').value)));$('seed').value=c.seed;request()}
 $('new').onclick=()=>{$('seed').value=Math.floor(Math.random()*1e6);$('seed').onchange()}
 if(c.mode==='wall'&&!c.plan&&!['well','spring'].includes(c.style)){
  const l=document.createElement('label');l.innerHTML='<input id="batch" type="checkbox"> 100 walls · Far model';$('selectors').append(l);$('batch').checked=c.batch
  $('batch').onchange=()=>{c.batch=$('batch').checked;fields();request(true)}
 }
 $('tips').textContent={
 draw:'Draw to add to the outline or erase to cut away. Empty views leave the shape unconstrained. Use a transparent PNG or a black and white image.',
 ground:'Shift-drag to indent. Select a tool for footprints or hills. The recipe saves your tracks.',
 cliff:'Adjust the setback to control how far the rock overhangs its base.',
 wall:['well','spring'].includes(c.style)?'Diameter and rim height determine the courses. Water level is relative to the rim.':c.plan?'Draw a plan or load a blueprint. Orange marks entrances and teal marks windows.':c.batch?'All 100 instances share a shell and one material set.':'The near model has recessed joints. The far view uses the same joints as a relief map.'}[c.mode]
 for(const [title,...args] of groups[c.mode]){
  const el=document.createElement('div');el.className='section';el.textContent=title;$('sliders').append(el)
  for(const key of args){
   if(key==='roofAge'&&(!c.plan||c.plan.roof==='none'))continue
   if(key==='bend'&&(c.style==='house'||['well','spring'].includes(c.style)||c.plan)||key==='width'&&c.plan||key==='rise'&&(!c.plan||['none','flat'].includes(c.plan.roof)&&c.plan.crown!=='gable'))continue
   if(key==='life'&&c.mode==='ground'&&['sand','snow'].includes(c.style))continue
   const [label,min,max,step,suffix]=limits(c.mode,key,c.style)
   const l=document.createElement('label')
   l.textContent=label
   const output=document.createElement('output'),input=document.createElement('input')
   Object.assign(input,{id:key,type:'range',min,max,step,value:key==='roofAge'?c.plan.roofAge:c[key]})
   const sync=()=>output.textContent=(+input.value*(suffix===' %'?100:c.style==='coast'&&key==='width'?10:1)).toLocaleString('en-US',{maximumFractionDigits:2})+suffix
   input.oninput=()=>{if(window.felsDraft)document.body.dataset.ready='no';sync();if(key==='roofAge')c.plan.roofAge=+input.value;else c[key]=+input.value;clearTimeout(timer);timer=setTimeout(()=>request(false),145)}
   input.onchange=()=>{clearTimeout(timer);request(false)}
   sync();l.append(output,input);$('sliders').append(l)
  }
 }
}
function template(k){
 const wall=Object.hasOwn(vorlagen,k)
 if(!wall&&!Object.hasOwn(kuesten,k))throw Error('Unknown preset')
 if(wall)restore(vorlagen[k][1])
 else restore({format:'anderswelt-nature-1',...recipe('cliff','coast'),...kuesten[k][1],stamps:[]})
 $('profil').value=k
 if(!window.felsDraft)history.replaceState(null,'','?studie='+c.style+'&profil='+k+'#'+c.mode)
}
function activate(mode,style){
 $('detailLevel').value='-1'
 if(c)states[c.mode]={c,stamps}
 const prev=style?null:states[mode]
 c=prev?.c||recipe(mode,style);stamps=prev?.stamps||[]
 if(!window.felsDraft)window.history.replaceState(null,'','?studie='+c.style+'#'+mode)
 fields();request(true)
}
function resize(){
 const w=dom.clientWidth,h=dom.clientHeight;eye.aspect=w/Math.max(h,1);eye.updateProjectionMatrix();render.setSize(w,h);edit.resize()
 show()
}
function show(){
 if(!current)return
 const lock=+$('detailLevel').value
 const h=render.domElement.height
 const geometryChanged=current.update?.(eye,h,lock>=0?lock:-1)
 if(geometryChanged)key.shadow.needsUpdate=true
 current.atlas?.update(eye,h,lock===-2?'image':lock<0?'auto':'mesh')
 const panel=current.atlas?.info().state
 if(geometryChanged||panel!==lastPanel||panel&&panel!=='mesh')stats()
 else if(current.lods?.length&&Math.round(current.lods[0].distance()*10)!==lastTick)showDistance(current.lods[0].metrics())
 lastPanel=panel;atlasInfo()
 render.render(scene,eye)
}
let lastTick
function showDistance(lod){
 lastTick=Math.round(lod.closest*10)
 if(current.atlas&&current.atlas.info().state!=='mesh')return
 const badge=$('lodRead'),text='LOD  ·  '+lod.counts.map((n,i)=>n?'L'+i+' × '+n:'').filter(Boolean).join('   /   ')+'   ·   Section '+lod.closest.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+' m'
 if(badge.textContent!==text)badge.textContent=text
}
function view(mode){
 if(!current)return
 const center=new T.Vector3(...current.target),d=current.scale/Math.tan(eye.fov*Math.PI/360)*.515/Math.min(1,eye.aspect/1.26)
 const dir=new T.Vector3(...current.eye).normalize()
 if(mode==='detail'){
  if(c.plan){
   const e=normalize(c.plan).edges[0]
   center.set(current.detail[0],.47*c.height,current.detail[1])
   dir.set(-e.unit[1]*e.out,.12,e.unit[0]*e.out).normalize()
  }else if(['well','spring'].includes(c.style)){
   center.set(.08,c.height*.958,.06);dir.set(.46,c.style==='well'?.564:1.291,1).normalize()
  }else if(c.mode==='wall'&&!c.batch){
   center.set(c.width*(c.style==='house'?.14:-.24),c.height*.52,c.depth*.5)
   dir.set(-.37,.1,1).normalize()
  }
  if(current.bay){center.set(0,.37*c.height,current.bay.face(0,.37*c.height));dir.set(-.31,.1,1).normalize()}
  if(c.mode==='ground'){center.y=current.sample(0,0);dir.set(.4,.45,1).normalize()}
  eye.position.copy(center).addScaledVector(dir,c.mode==='ground'?1.56:Math.max(.88,d*.234))
 }else{
  eye.position.copy(center).addScaledVector(dir,d*(mode==='eye'?.72:1))
  if(mode==='eye'){eye.position.y=1.65;center.y=Math.min(1.71,center.y)}
 }
 controls.target.copy(center);eye.lookAt(center);eye.updateMatrixWorld();controls.update();show()
}
// Select one joint from either side. Use both actual wall normals,
 // including on a concave outline or a plan traced in reverse order.
function joint(index=0,mode='outside'){
 if(!current?.plan)throw Error('Open a house or a wall first.')
 const {spec,edges,points}=normalize(current.plan),n=points.length,house=spec.kind==='house'
 if(!(Number.isInteger(index)&&index>=0&&index<n&&['outside','inside','over'].includes(mode)))throw Error('Invalid corner view')
 const a=edges[index-1]||(house?edges.at(-1):edges[0]),b=edges[index]||a
 const [x,z,height]=points[index],s=mode==='inside'?-1:1,over=mode==='over'
 const unit=new T.Vector3(-a.unit[1]-b.unit[1],0,a.unit[0]+b.unit[0]).normalize().multiplyScalar(a.out*s)
 const target=new T.Vector3(x,over?height:Math.min(height*.52,1.52),z)
 const radius=Math.min(.59*Math.min(a.length,b.length),1.79+.91*spec.thickness)
 // Avoid standing behind an opposing wall when inspecting a narrow room.
 let reach=Math.max(spec.thickness*.74+.48,radius)
 for(const edge of edges){
  if(edge===a||edge===b)continue
  const [u,v]=edge.unit,cross=unit.x*v-unit.z*u
  if(Math.abs(cross)<.00001)continue
  const X=edge.a[0]-x,Z=edge.a[1]-z,t=(X*v-Z*u)/cross,f=(X*unit.z-Z*unit.x)/cross
  if(t>0&&f>=0&&f<=edge.length)reach=Math.min(reach,Math.max(.34,t-spec.thickness*.51-.089))
 }
 controls.target.copy(target)
 eye.position.copy(target).addScaledVector(unit,over?reach*.38:reach)
 eye.position.y+=over?Math.max(1.81,spec.thickness*3.1):.16
 eye.lookAt(target);eye.updateMatrixWorld();controls.update();show();$('inspectJoint').value=String(index)
 return {eye:eye.position.toArray(),target:target.toArray(),stats:stats()}
}
function stats(){
 let tris=0,pieces=0,assets=0,fullAssets=0
 const groups=[]
 current.root.traverse(m=>{if(!m.isMesh)return
  const full=m.userData.lod?.metrics().total??(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1)
  if(m.userData.asset)fullAssets+=full
  if(!m.visible)return
  const count=m.userData.lod?.metrics().visible??full
  tris+=count;pieces++;if(m.userData.asset)assets+=count
  groups.push({name:m.name,model:!!m.userData.asset,triangles:count,full})
 })
 const atlas=current.atlas?.info(),billboard=atlas&&atlas.state!=='mesh'
 for(const entry of groups)if(billboard&&atlas.state!=='bridge'&&entry.model){tris-=entry.triangles;pieces--;entry.shadowTriangles=entry.triangles;entry.triangles=0}
 if(billboard){
  if(atlas.state!=='bridge')assets=0
  assets+=2;tris+=2;pieces++
  groups.push({name:'Turntable',model:true,triangles:2,full:0})
 }
 const fmt=n=>Math.round(n).toLocaleString('en-US')
 $('meter').textContent=(render.backend.isWebGPUBackend?'WebGPU':'WebGL 2')+'  ·  '+fmt(assets)+' Δ Model  ·  '+fmt(tris)+' Δ Scene'
 $('notice').textContent=current.subtitle+' · '+pieces+' geometry groups. OBJ stores the shape. The recipe preserves materials, sketches and edits.'
 const lod=current.lods?.map(a=>a.metrics())||[]
 const badge=$('lodRead')
 badge.hidden=!lod.length&&!billboard
 $('levelField').hidden=!lod.length&&!atlas
 if(billboard)badge.textContent=(atlas.state==='bridge'?'Blend · '+Math.round(atlas.blend*100)+' %':'Far view · '+(atlas.direction+1)+' / 144')+' · '+atlas.distance.toFixed(1)+' m'
 else if(lod.length)showDistance(lod[0])
 return {tris,pieces,assets,fullAssets,lod,groups,atlas}
}
async function request(fit=false){
 clearTimeout(timer)
 document.body.dataset.ready='no';msg('Building geometry …')
 pending={id:++seq,config:{...c},fit:fit||pending?.fit,masks:pad.get(),stamps:stamps.slice()}
 if(building)return
 building=1
 while(pending){
  const task=pending;pending=null
  await new Promise(resolve=>requestAnimationFrame(resolve))
  try{
   const cfg=task.config,rad=cfg.light*Math.PI/180
   const coast=cfg.style==='coast'
   const s=new T.Vector3((coast?.597:-.72)*Math.cos(rad),Math.sin(rad),(coast?.802:.694)*Math.cos(rad)).normalize()
   const fresh=await make(cfg,task.masks,task.stamps,s)
   if(seq!==task.id){freeGroup(fresh.root);if(pending)pending.fit||=task.fit;continue}
   sun.copy(s);const last=current
   current=fresh;scene.add(fresh.root)
   if(last){last.atlas?.dispose();scene.remove(last.root);freeGroup(last.root)}
   const span=current.scale*(coast?1.95:1.14)
   key.target.position.set(...current.target);key.position.copy(key.target.position).addScaledVector(sun,2*span)
   Object.assign(key.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.01,far:4*span})
   key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.00057*span
   key.shadow.needsUpdate=true
   scene.environmentIntensity=coast?.911:c.mode==='draw'?.63:.54
   scene.fog=c.mode==='cliff'?new T.FogExp2(c.style==='coast'?0xe1e5df:0x9ca892,(coast?.353:.195)/span):null
   scene.background=c.mode==='cliff'?new T.Color(scene.fog.color):null
   scene.backgroundNode=coast?coastalSky(s):null
   dom.classList.toggle('shore',coast)
   if(c.mode==='wall'&&!c.batch){
    const plan=structuredClone(current.plan||cfg);delete plan.stamps
    current.atlas=surroundAtlas({root:current.root,renderer:render,scene,sun:key,plan,pool:atlasCache,draw:redraw,change:atlasInfo})
   }
   $('bakeRow').hidden=$('atlasOption').hidden=!current.atlas
   if(!current.atlas&&$('detailLevel').value==='-2')$('detailLevel').value='-1'
   $('heading').textContent=c.plan?(c.plan.trim==='frame'?'Timber framing':c.plan.crown==='battlements'?(c.plan.kind==='house'?'Watchtower':'Curtain wall'):c.plan.kind==='wall'?'Wall run':'House'):types[c.mode][c.style]
   $('meta').textContent='WORLD TREE   /   '+String(c.seed).padStart(4,'0')
   if(c.plan&&current.plan){
    c.plan=current.plan;edit.sync(current.plan)
    const sel=$('inspectJoint'),i=Math.min(c.plan.points.length-1,Math.max(sel.selectedIndex,0))
    sel.replaceChildren(...c.plan.points.map((_,k)=>new Option('Corner '+(k+1),String(k))));sel.selectedIndex=i
   }
   if(presetEye?.length===6&&presetEye.every(v=>Number.isFinite(v)&&Math.abs(v)<20000)){
    eye.position.fromArray(presetEye);controls.target.fromArray(presetEye,3);eye.lookAt(controls.target)
    eye.updateMatrixWorld();controls.update();show();presetEye=null
   }else if(task.fit||!last)view('whole');else show()
   stats();msg('');document.body.dataset.ready='yes'
  }catch(err){
   console.error(err);msg(err.message);document.body.dataset.ready='error'
  }
 }
 building=0
}
function stamp(a,last=true){
 if(stamps.length>=4000){msg('Ground edit limit reached (4,000). Save the recipe or clear tracks.');return}
 current.paint(a,last||stamps.length===3999);stamps.push(a)
}
function flush(){
 current.replant();key.shadow.needsUpdate=true;show();stats()
}
function hit(e){
 const b=dom.getBoundingClientRect()
 ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},eye)
 return ray.intersectObjects(current.root.children,false)[0]?.point
}
function mark(e,first=false){
 if(!active||!current.pick)return
 const b=dom.getBoundingClientRect()
 ray.setFromCamera({x:(e.clientX-b.left)*2/b.width-1,y:1-(e.clientY-b.top)*2/b.height},eye)
 const point=ray.intersectObject(current.pick)[0]?.point;if(!point)return
 const foot=active==='foot'
 if(!first&&historyTap&&point.distanceTo(historyTap)<(foot?.34:.068))return
 const angle=historyTap?Math.atan2(historyTap.x-point.x,historyTap.z-point.z):0
 stamp([point.x,point.z,foot?.171:.38,(e.pressure&&e.pointerType==='pen'?Math.max(.17,e.pressure):1)*(foot?1:.59),active,angle])
 historyTap=point;key.shadow.needsUpdate=true;show()
}
function events(){
 $('detailLevel').onchange=show
 let side='outside'
 for(const k of ['outside','inside','over'])$(k).onclick=()=>{side=k;joint(+$('inspectJoint').value,k)}
 $('inspectJoint').onchange=()=>joint(+$('inspectJoint').value,side)
 for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>activate(b.dataset.tab)
 $('back').onclick=()=>{location.href='./Felslabor.html#rock'}
 $('whole').onclick=()=>view('whole');$('detail').onclick=()=>view('detail');$('eye').onclick=()=>view('eye')
 $('full').onclick=()=>{const full=document.body.classList.toggle('focus');$('full').textContent=full?'Back':'Full screen';resize()}
 document.onkeydown=e=>{if(e.key==='Escape'&&document.body.classList.contains('focus'))$('full').click()}
 $('reset').onclick=()=>{stamps=[];request()}
 $('trail').onclick=()=>{
  if(!current.paint)return
  for(let i=0;i<11;i++){const z=(i-5)*Math.min(.48,c.depth/12);stamp([.42*Math.sin(.84*z+.31*c.seed)+.22*z+.099*(i%2?1:-1),z,.16,1,'foot',Math.PI+.22+.35*Math.cos(.84*z+.31*c.seed)],i===10)}
  flush()
 }
 const canvas=render.domElement
 $('action').onchange=()=>{controls.enabled=$('action').value==='camera';canvas.style.cursor=controls.enabled?'':'crosshair'}
 canvas.addEventListener('pointerdown',e=>{
  if(!current?.pick||e.button!==0||building)return
  if(!e.shiftKey&&$('action').value==='camera')return
  active=$('action').value==='camera'?'press':$('action').value
  controls.enabled=false;e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId);historyTap=null;mark(e,true)
 },true)
 canvas.addEventListener('pointermove',e=>mark(e))
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{if(active){active=false;$('action').onchange();flush()}})
 canvas.ondblclick=e=>{if(!current||!controls.enabled)return;const p=hit(e);if(p){controls.target.copy(p);controls.update();show()}}
}
function save(filename,blob){
 const a=document.createElement('a');a.download=filename;a.href=URL.createObjectURL(blob);a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),6000)
}
const snapshot=()=>structuredClone({format:'anderswelt-nature-1',...c,plan:c.plan?current?.plan:undefined,stamps,masks:c.mode==='draw'?pad.pack():undefined})
function restore(obj){
 const {stamps:marks,masks,...next}=nature(obj)
 const {mode,style}=next
 if(mode==='draw')pad.restore(masks)
 if(c)states[c.mode]={c,stamps}
 c=next;stamps=marks.slice()
 if(!window.felsDraft)history.replaceState(null,'','?studie='+c.style+'#'+mode)
 fields();request(true)
}
async function buildPlan(input){
 const item=toRecipe(input)
 restore(item)
 const ticket=seq
 while(document.body.dataset.ready==='no'&&ticket===seq)await new Promise(r=>requestAnimationFrame(r))
 if(ticket!==seq)throw Error('A new request replaced this build.')
 if(document.body.dataset.ready!=='yes')throw Error(info.textContent)
 return {plan:current.plan,...stats()}
}
function io(){
 $('save').onclick=()=>save(c.mode+'-'+c.seed+'.json',new Blob([JSON.stringify(snapshot())],{type:'application/json'}))
 $('read').onclick=()=>$('source').click()
 $('source').onchange=async e=>{
  if(!e.target.files[0])return
  try{restore(JSON.parse(await e.target.files[0].text()))}catch(err){msg(err.message)}finally{e.target.value=''}
 }
 $('obj').onclick=()=>{
  if(!current||building)return
  const g=new T.Group()
  current.root.children.filter(o=>o.userData.asset).forEach(o=>{const m=new T.Mesh(o.userData.lod?.full()||o.geometry,o.material);m.name=o.name.replaceAll(' ','_');g.add(m)})
  save(c.style+'-'+c.seed+'.obj',new Blob([new OBJExporter().parse(g)],{type:'text/plain'}));g.clear()
 }
 $('farView').onclick=()=>{$('detailLevel').value='-1';farView()}
 $('bake').onclick=async()=>{
  try{
   const a=obtain()
   if(!a.info().atlas){await bakeNow();return}
   save('Structure-'+c.seed+'-144.zip',await a.save())
  }catch(e){msg(e.message)}
 }
 $('takeAtlas').onclick=()=>$('atlasFile').click()
 $('atlasFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  try{
   if(file.size>80000000)throw Error('Atlas file too large.')
   obtain().install(readArchive(new Uint8Array(await file.arrayBuffer())));show();msg('')
  }catch(err){msg(err.message)}finally{e.target.value=''}
 }
 window.landschaft={types:()=>structuredClone(types),recipe:(mode,style)=>({format:'anderswelt-nature-1',...recipe(mode,style),stamps:[],masks:mode==='draw'?[null,null,null]:undefined}),atlas:bakeNow,atlasZip:()=>obtain().save(),installAtlas:data=>obtain().install(readArchive(data)),far:farView,corner:joint,viewpoint:()=>({eye:eye.position.toArray(),target:controls.target.toArray(),fov:eye.fov}),template,templates:()=>structuredClone({vorlagen,kuesten}),build:buildPlan,validate:p=>normalize(p).spec,plan:()=>structuredClone(current?.plan??null),examples:()=>structuredClone([sampleHouse,sampleWall]),
  segments:()=>current?.lods?.map(a=>({name:a.mesh.name,parts:a.segments()}))||[],
  camera:(position,target)=>{if(![position,target].every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('Two XYZ vectors required.');eye.position.set(...position);controls.target.set(...target);controls.update();show();return stats()},
  snapshot,restore,activate,stats,ready:()=>document.body.dataset.ready,
  mask:async(index,file,negative=false)=>{if(![0,1,2].includes(index))throw Error('Select a view from 0 to 2');if(c.mode!=='draw')activate('draw');await pad.fromImage(index,file,negative);request(true)},
  contact:()=>current?.contact?.(),sample:(x,z)=>{const a={};current?.sample?.(x,z,a);return a}}
}
async function start(){
 render.setPixelRatio(Math.min(1.6,devicePixelRatio))
 render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.06
 render.shadowMap.enabled=true;render.shadowMap.type=T.PCFShadowMap
 await render.init();dom.prepend(render.domElement)
 const env=await new HDRLoader().loadAsync('data:application/octet-stream;base64,'+media['forest_slope.hdr'])
 env.mapping=T.EquirectangularReflectionMapping;scene.environment=env
 key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.autoUpdate=false
 key.shadow.bias=-.00015;key.shadow.radius=3.1;scene.add(key,key.target)
 controls=new OrbitControls(eye,render.domElement)
 controls.minDistance=.12;controls.maxDistance=2800;controls.maxPolarAngle=Math.PI*.7
 controls.addEventListener('change',show);new ResizeObserver(resize).observe(dom);resize()
 events();io()
 if(window.felsDraft){
  const style=document.createElement('style')
  style.textContent='header{display:none!important}body:not(.focus){grid-template-rows:minmax(0,1fr)}aside{border-color:#48574f;background:#101b17}.overlay small{display:none}@media(max-width:780px){body:not(.focus){grid-template-rows:52dvh auto}}'
  document.head.append(style)
  restore(window.felsDraft.value)
  return
 }
 const mode=location.hash.slice(1)
 const m=Object.hasOwn(types,mode)?mode:'wall',s=new URLSearchParams(location.search).get('studie')
 const preset=new URLSearchParams(location.search).get('profil')
 if(preset&&Object.hasOwn(m==='wall'?vorlagen:kuesten,preset))template(preset)
 else activate(m,Object.hasOwn(types[m],s)?s:undefined)
}
start().catch(e=>{console.error(e);msg(e.message);document.body.dataset.ready='error'})
