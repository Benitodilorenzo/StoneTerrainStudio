import {stoneMaps,release} from './scans.mjs'
import {labels} from './sorten.mjs'
import {bakeField} from './anchor.mjs'
import {cuts,names as lodNames,levels} from './levels.mjs'
import {footShadow} from './shade.mjs'
import {waterEvents,waterTypes} from './water.mjs'
import {distanceStudy} from './distance.mjs'
import {nativeParts} from './bridge.mjs'
import * as T from 'three/webgpu'
import {uniform} from 'three/tsl'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {generate,defaults,lithology} from './rock.mjs'
import {inspectMaterial} from './material.mjs'
const $=s=>document.getElementById(s)
for(const [id,label] of Object.entries(labels).slice(4))$('rock').add(new Option(label,id))
const sets=[
 {...defaults,kind:'boulder'},
 {...defaults,rock:'gohrisch',kind:'slab',seed:782,width:3.1,height:1.04,depth:2.17,moss:.47,wet:.08,wear:.57},
 {...defaults,rock:'limestone',kind:'field',seed:159,width:2,height:2.33,depth:1.71,moss:.62,wet:.18,wear:.53},
 {...defaults,rock:'sandstone',kind:'talus',seed:441,width:2.7,height:1.97,depth:1.51,moss:.37,wet:.86,wear:.27}
]
for(const [index,id] of ['basalt','slate','gneiss','chalk','rhyolite','quartzite','tuff','dolomite'].entries()){
 const kind=['menhir','slab','field','boulder','talus','boulder','field','talus'][index]
 const [width,height,depth]=[[1.3,3.8,1.25],[3.3,.77,2.1],[2.7,1.8,2.1],[3,2,2],[2,1.8,1.8],[2,1.6,1.9],[2.4,1.4,2],[2.9,2.5,2.3]][index]
 sets.push({...defaults,kind,rock:id,seed:662+41*index,width,height,depth,moss:[.18,.39,.51,.06,.12,.02,.22,.35][index],wet:.21})
 $('preset').add(new Option(labels[id]+' · '+['Column','Broken slab','Forest boulder','Steep bank','Scree','Pale boulder','Slope','Rock spur'][index]))
}
const sliders=[
 ['height','Height',.25,10,.01,' m'],['width','Width',.25,10,.01,' m'],['depth','Depth',.25,10,.01,' m'],
 ['wear','Weathering',0,1,.01,' %'],['moss','Moss cover',0,1,.01,' %'],['wet','Wetness',0,1,.01,' %'],
 ['az','Sun direction',-180,180,1,'°'],['alt','Sun elevation',3,89,1,'°']
]
const cfg={},wet=uniform(0),sun=uniform(new T.Vector3())
let latest,render,controls,rock,stage=$('stage'),materialCache,shot='whole',ready=false,pending=0,hidden=false,oldMoss
const world=new T.Scene(),eye=new T.PerspectiveCamera(35,1,.015,2500)
const key=new T.DirectionalLight(0xfff0d9,3.8)
key.castShadow=true;key.shadow.autoUpdate=false;key.shadow.mapSize.set(2048,2048)
key.shadow.bias=-.00015;key.shadow.normalBias=.0011
key.shadow.radius=5.5
world.add(key,key.target)
const shade=footShadow(),floor=shade.plane
world.add(floor)
const contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0x1e211c}))
contact.rotation.x=-Math.PI*.5;contact.position.y=.001
const cc=document.createElement('canvas');cc.width=cc.height=128
const cx=cc.getContext('2d'),gradient=cx.createRadialGradient(64,64,0,64,64,64)
gradient.addColorStop(0,'#000d');gradient.addColorStop(.49,'#0008');gradient.addColorStop(.76,'#0003');gradient.addColorStop(1,'#0000')
cx.fillStyle=gradient;cx.fillRect(0,0,128,128);contact.material.map=new T.CanvasTexture(cc);world.add(contact)
const names=['rock','kind','seed',...sliders.map(l=>l[0])]
for(const [id,title,min,max,step,suffix] of sliders){
 const label=document.createElement('label')
 label.innerHTML=title+'<output id="'+id+'Val"></output><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'">'
 $(['width','height','depth'].includes(id)?'measure':'climate').append(label)
 const update=()=>{$(id+'Val').value=(suffix===' %'?Math.round(100*$(id).value):Number($(id).value).toFixed(suffix==='°'?0:2)).toLocaleString('en-US')+suffix}
 $(id).oninput=()=>{update();if(ready&&['az','alt','wet'].includes(id)){study.invalidate();if(id==='wet'){raining=false;syncWeather()}cfg[id]=+$(id).value;light();draw()}}
 $(id).sync=update
}
let override=null,study,raining=false,spritz=false,frame=0,lastTime=0,transient=false
const events=waterEvents()
function draw(){
 if(render&&ready){
  render.info.reset();study.show(raining||transient,override)
  render.render(world,eye)
  const mem=render.info.memory
  $('total').textContent='Lab total · '+(mem.total/1048576).toFixed(1)+' MiB laut Three.js'
 }
}
function clearWeather(){
 cancelAnimationFrame(frame);frame=0;lastTime=0;transient=false;events.clear()
 raining=spritz=false
 $('hint').textContent='';syncWeather()
}
function syncWeather(){
 for(const [id,active] of [['rain',raining],['splash',spritz]]){
  $(id).classList.toggle('active',active);$(id).setAttribute('aria-pressed',active)
 }
 $('rain').textContent=raining?'Stop':'Rain'
 if(raining)$('atlas').disabled=true
 else if(!$('atlas').textContent.startsWith('Views · '))$('atlas').disabled=false
 stage.classList.toggle('spray',spritz)
}
function updateWet(f){
 cfg.wet=wet.value=f;$('wet').value=f;$('wet').sync()
}
function animate(now){
 frame=0
 if(!ready)return
 const dt=lastTime?Math.min(.2,(now-lastTime)/1000):0
 lastTime=now
 if(raining){
  updateWet(Math.min(1,cfg.wet+dt*2.15/waterTypes[cfg.rock].seconds))
  if(cfg.wet===1){raining=false;syncWeather()}
 }
 transient=events.tick(now)
 draw()
 if(transient||raining)requestWeather()
 else lastTime=0
}
function requestWeather(){if(!frame)frame=requestAnimationFrame(animate)}
function splash(hit){
 if(!hit||!ready)return false
 events.hit(hit.point,hit.face.normal,cfg.rock,Math.min(.78,Math.max(cfg.width,cfg.height,cfg.depth)*.41))
 transient=true;requestWeather();return true
}
function surface(x,y){
 const ray=new T.Raycaster()
 eye.updateMatrixWorld()
 ray.setFromCamera(new T.Vector2(x,y),eye)
 return ray.intersectObject(rock)[0]
}
function changeWet(v){
 clearWeather();study.invalidate();updateWet(v);draw()
}
function light(){
 const h=cfg.alt*Math.PI/180,a=cfg.az*Math.PI/180
 sun.value.set(Math.sin(a)*Math.cos(h),Math.sin(h),Math.cos(a)*Math.cos(h));wet.value=cfg.wet
 key.shadow.needsUpdate=true
 key.target.position.set(0,.5*cfg.height,0)
 key.position.copy(key.target.position).addScaledVector(sun.value,10)
 const s=1.7*Math.hypot(cfg.width,cfg.depth,cfg.height)/2
 Object.assign(key.shadow.camera,{left:-s,right:s,bottom:-s,top:s,near:.1,far:22});key.shadow.camera.updateProjectionMatrix()
 key.intensity=2.97+Math.sin(h)*.57
 world.environmentIntensity=.69
 if(latest)shade.set(latest.mesh,sun.value)
}
function resetCamera(type=shot){
 shot=type
 const s=Math.max(cfg.height*1.25,Math.hypot(cfg.width,cfg.depth)/Math.max(1,eye.aspect)*1.12)
 const d=.5*s/Math.tan(eye.fov*Math.PI/360)
 controls.target.set(0,cfg.height*.47,0)
 eye.position.set(.56,.34,1).normalize().multiplyScalar(d*1.1).add(controls.target)
 eye.lookAt(controls.target);eye.updateMatrixWorld()
 if(shot==='eye'){study.human();return}
 if(shot==='macro'){
  const ray=new T.Raycaster();ray.setFromCamera({x:-.07,y:.15},eye)
  const hit=ray.intersectObject(rock)[0]
  if(hit){controls.target.copy(hit.point);eye.position.sub(hit.point).normalize().multiplyScalar(.79).add(hit.point)}
 }
 controls.update();draw()
}
function read(){
 for(const n of names)cfg[n]=['rock','kind'].includes(n)?$(n).value:Number($(n).value)
 cfg.seed=Math.min(2147483647,Math.max(0,Math.round(cfg.seed)));$('seed').value=cfg.seed
}
async function refresh(fit=true){
 const token=++pending
 read();ready=false;$('msg').hidden=false;$('msg').textContent='Building rock …'
 document.body.dataset.ready='no'
 await new Promise(resolve=>requestAnimationFrame(resolve))
 const data=await stoneMaps(lithology[cfg.rock].map,materialCache)
 if(token!==pending){if(data!==materialCache)release(data.maps);return}
 const mesh=generate(cfg,data.heightAt)
 study?.dispose();clearWeather()
 if(materialCache&&materialCache!==data)release(materialCache.maps)
 materialCache=data
 const surface=bakeField(mesh),maps={...data.maps,surface}
 latest={mesh}
 study=distanceStudy({world,render,eye,key,cfg,mesh,material:inspectMaterial(cfg,maps,wet,sun,events),
   surface,makeBake:()=>inspectMaterial(cfg,maps,wet,sun),draw,controls})
 rock=study.probe
 contact.scale.set(cfg.width*1.42,cfg.depth*1.42,1)
 $('title').textContent=$('rock').selectedOptions[0].text+' · '+String(cfg.seed).padStart(4,'0')
 $('bare').textContent=cfg.moss>0?'Remove moss':'With moss'
 light();if(fit)resetCamera()
 ready=true;$('msg').hidden=true
 draw();document.body.dataset.ready='yes'
}
function select(index){
 const c={...sets[index],az:-49,alt:31}
 for(const n of names){$(n).value=c[n];$(n).sync?.()}
 $('lod').value='auto';shot='whole';return refresh()
}
function resize(){if(!render)return;const w=stage.clientWidth,h=stage.clientHeight;eye.aspect=w/h;eye.updateProjectionMatrix();render.setSize(w,h);draw()}
async function loadRecipe(obj){
 const c={...obj,...obj.light}
 if(obj.format!=='anderswelt-rock-1'||names.some(k=>$(k).tagName==='SELECT'?!Array.from($(k).options).some(o=>o.value===c[k]):!Number.isFinite(c[k])||c[k]<+$(k).min||c[k]>+$(k).max)||!Number.isInteger(c.seed))throw Error('Invalid parameters')
 for(const k of names){$(k).value=c[k];$(k).sync?.()}
 shot='whole';await refresh()
}
async function init(){
 render=new T.WebGPURenderer({alpha:true,antialias:true})
 render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.02;render.shadowMap.enabled=true;render.shadowMap.type=T.PCFShadowMap
 render.setPixelRatio(Math.min(1.75,window.devicePixelRatio))
 await render.init();render.info.autoReset=false;stage.prepend(render.domElement)
 const env=await new HDRLoader().loadAsync('data:application/octet-stream;base64,'+media['forest_slope.hdr'])
 env.mapping=T.EquirectangularReflectionMapping;world.environment=env
 controls=new OrbitControls(eye,render.domElement);controls.minDistance=.13;controls.maxDistance=2000;controls.maxPolarAngle=Math.PI*.509
 controls.addEventListener('change',draw)
 new ResizeObserver(resize).observe(stage);resize()
 render.domElement.ondblclick=e=>{
  const rect=stage.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2((e.clientX-rect.x)/rect.width*2-1,1-(e.clientY-rect.y)/rect.height*2),eye)
  const hit=ray.intersectObject(rock)[0];if(hit){controls.target.copy(hit.point);controls.update()}
 }
 for(const n of names)if(!['az','alt','wet'].includes(n))$(n).onchange=()=>refresh(!['wear','moss'].includes(n))
 $('reset').onclick=$('preset').onchange=()=>select(+$('preset').selectedIndex)
 function automatic(){$('lod').value='auto'}
 $('whole').onclick=()=>{automatic();resetCamera('whole')};$('macro').onclick=()=>{automatic();resetCamera('macro')}
 $('distance').onclick=()=>{automatic();study.atMetres(40)}
 $('eye').onclick=()=>{
  automatic();$('measureButton').setAttribute('aria-pressed','true')
  resetCamera('eye')
 }
 $('measureButton').onclick=()=>{
  const b=$('measureButton')
  b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));draw()
 }
 $('dry').onclick=()=>{if(ready)changeWet(0)}
 $('rain').onclick=()=>{
  if(!ready)return
  raining=!raining;study.invalidate();syncWeather();requestWeather()
 }
 $('splash').onclick=()=>{
  if(!ready)return
  spritz=!spritz;syncWeather()
  $('hint').textContent=spritz?'Click the rock to place a splash':''
  if(spritz)splash(surface(0,0))
 }
 let startX,startY
 render.domElement.addEventListener('pointerdown',e=>{startX=e.clientX;startY=e.clientY})
 render.domElement.addEventListener('click',e=>{
  if(!ready||!(e.shiftKey||spritz)||Math.hypot(startX-e.clientX,startY-e.clientY)>5)return
  const b=render.domElement.getBoundingClientRect()
  if(splash(surface((e.clientX-b.x)/b.width*2-1,1-2*(e.clientY-b.y)/b.height)))$('hint').textContent=''
 })
 for(const b of document.querySelectorAll('[data-meters]'))b.onclick=()=>{automatic();study?.atMetres(+b.dataset.meters)}
 $('auto').onclick=()=>{automatic();draw()}
 $('lod').onchange=draw
 $('atlas').onclick=()=>{if(ready&&!raining)study.save()}
 if(location.hash==='#test'||window.felsDraft)window.lab={
  snapshot:()=>{const {alt,az,...settings}=cfg;return {format:'anderswelt-rock-1',...settings,light:{az,alt}}},
  restore:loadRecipe,
  pigment:b=>study.pigment(b),cuts:()=>cuts.slice(1),atScore:(...a)=>study.atScore(...a),
  lock:(from,t)=>{override=from?{from,to:levels[levels.indexOf(from)+1],t,size:500}:null;draw()},
  at:(...a)=>study.at(...a),metres:(...a)=>study.atMetres(...a),set:async values=>{
   for(const [k,v] of Object.entries(values)){$(k).value=v;$(k).sync?.()}
   await refresh(false)
  },stats:()=>({...study.stats(),wet:cfg.wet,renderTriangles:render.info.render.triangles,draws:render.info.render.drawCalls,geometries:render.info.memory.geometries,textures:render.info.memory.textures,buffers:{...render.info.memory}}),
  bake:async()=>!!await study.ensure(),splash:(x=0,y=0)=>splash(surface(x,y)),wet:changeWet,
  time:t=>{cancelAnimationFrame(frame);frame=0;transient=events.tick(performance.now()+1000*t);draw()},
  lod:l=>{override=null;$('lod').value=l;draw()},go:(i)=>select(i),captureState:()=>render.backend.isWebGPUBackend,
  focus:(x,y,r)=>{
   const hit=surface(x,y)
   if(!hit)throw Error('No hit')
   controls.target.copy(hit.point)
   eye.position.sub(hit.point).normalize().multiplyScalar(r).add(hit.point)
   eye.lookAt(controls.target);eye.updateMatrixWorld();controls.update();draw()
  },
  sample:n=>{
   draw()
   const canvas=render.domElement,c=document.createElement('canvas')
   c.width=c.height=n
   const ctx=c.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(canvas,(canvas.width-n)/2,(canvas.height-n)/2,n,n,0,0,n,n)
   return c.toDataURL('image/png')
  },
  noFloor:b=>{floor.visible=contact.visible=!b;draw()}
 }
 $('next').onclick=()=>{$('seed').value=Math.floor(Math.random()*1e6);refresh()}
 $('bare').onclick=()=>{if(cfg.moss>0)oldMoss=cfg.moss;$('moss').value=cfg.moss>0?0:oldMoss||.6;$('moss').sync();refresh(false)}
 $('full').onclick=()=>{document.body.classList.toggle('clean');resize()}
 document.onkeydown=e=>{if((e.key==='h'||e.key==='H'||(e.key==='Escape'&&document.body.classList.contains('clean')))&&e.target.tagName!=='INPUT')$('full').click()}
 $('export').onclick=()=>{
  if(!ready)return; const {alt,az,...settings}=cfg
  const blob=new Blob([JSON.stringify({format:'anderswelt-rock-1',...settings,light:{az,alt}},null,2)],{type:'application/json'})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Rock-'+cfg.rock+'-'+cfg.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 $('native').onclick=()=>{
  if(!ready)return
  const compact=!$('allDetail').checked; const blob=new Blob(nativeParts({...latest.mesh,cfg:{...cfg}},compact?null:study.leaves(),materialCache.heightAt,compact),{type:'application/octet-stream'})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Rock-'+cfg.rock+'-'+cfg.seed+(compact?'-compact':'-near')+'.forest';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 $('restore').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  try{
   await loadRecipe(JSON.parse(await file.text()))
  }catch(err){alert('Could not load recipe. '+err.message)}finally{e.target.value=''}
 }
 $('lod').innerHTML='<option value="auto">Auto</option>'+levels.map(k=>'<option value="'+k+'">'+lodNames[k]+'</option>').join('')
 const preset=new URLSearchParams(location.search).get('gestein')
 $('preset').selectedIndex=Math.max(0,sets.findIndex(a=>a.rock===preset))
 if(window.felsDraft){
  const obj=window.felsDraft.value
  $('preset').selectedIndex=Math.max(0,sets.findIndex(a=>a.rock===obj.rock&&a.kind===obj.kind))
  const style=document.createElement('style')
  style.textContent='aside>h1,aside>small,aside>button[onclick],#note a{display:none!important}aside{background:#101b17!important}'
  document.head.append(style)
  await loadRecipe(obj)
 }else await select($('preset').selectedIndex)
}
init()

