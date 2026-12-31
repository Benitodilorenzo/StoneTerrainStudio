import * as T from 'three/webgpu'
import {uniform,attribute,positionLocal,mix} from 'three/tsl'
import {meter,eyeHeight} from './meter.mjs'
import {grow,triangleLimit} from './rock.mjs'
import {patch} from './transition.mjs'
import {lower,geometryBytes,names,plan,projectedBudget,destination,ease} from './levels.mjs'
import {bake,archive,impostor} from './atlas.mjs'

const $=id=>document.getElementById(id)
function buffer(g,extras){
 const geo=new T.BufferGeometry()
 for(const [name,v] of Object.entries({position:g.positions,...extras}))geo.setAttribute(name,new T.BufferAttribute(v,3))
 if(g.bio)geo.setAttribute('bio',new T.BufferAttribute(g.bio,4,true))
 geo.setIndex(new T.BufferAttribute(g.indices,1))
 return geo
}
export function geology(g){
 return buffer({positions:g.positions,indices:g.indices},{normal:g.normals,coarse:destination(g)})
}
const format=n=>n<1048576?Math.round(n/1024)+' KiB':(n/1048576).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' MiB'
export function distanceStudy({world,render,eye,key,cfg,mesh,material,surface,makeBake,draw,controls}){
 const center=new T.Vector3(0,cfg.height*.5,0),major=Math.max(cfg.height,cfg.width,cfg.depth)
 const ruler=meter(mesh,eye)
 const morph=uniform(0)
 material.positionNode=mix(positionLocal,attribute('coarse','vec3'),morph)
 const fine=geology(mesh)
 const probe=new T.Mesh(fine,material)
 const rock=new T.Mesh(fine,material)
 rock.castShadow=rock.receiveShadow=true
 world.add(rock)
 // Only reachable through #test. Compare unlit pigment separately from
 // true visibility changes and moving shadows on the simplified silhouette.
 let diagnostic
 function pigment(enabled){
  if(enabled&&!diagnostic){
   diagnostic=new T.MeshBasicNodeMaterial()
   diagnostic.colorNode=material.colorNode
   diagnostic.positionNode=material.positionNode
  }
  rock.material=enabled?diagnostic:material
  draw()
 }
 const models={fine:{geo:fine,g:mesh}}
 const scale=uniform(1)
 let shed=0,active='',shadowKey=''
 function releaseLater(id){
  if(id===active)return
  active=id;clearTimeout(shed)
  shed=setTimeout(()=>{
   for(const [k,v] of Object.entries(models))if(k!==active&&v.bound&&!(job&&k==='fine')){
    v.geo.dispose();v.bound=false
    if(k!=='fine')delete models[k]
   }
  },480)
 }
 let shoots,tufts,live=true,generation=0,atlas=null,job=null,flat,stats={},delay=0,clearing=0,loaded=0,pulse=0,bridge=null
 function grass(){
  if(!tufts)tufts=grow(mesh)
  if(shoots||!tufts.indices.length)return tufts
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.93,vertexColors:true})
  mat.positionNode=mix(attribute('anchor','vec3'),positionLocal,scale)
  shoots=new T.Mesh(buffer(tufts,{normal:tufts.normals,color:tufts.colors,anchor:tufts.anchor}),mat)
  shoots.castShadow=shoots.receiveShadow=true
  world.add(shoots)
  return tufts
 }
 function clearShoots(){
  if(shoots){world.remove(shoots);shoots.geometry.dispose();shoots.material.dispose();shoots=null}
  tufts=null
 }
 function clearFlat(){
  if(flat){world.remove(flat.plane);flat.dispose();flat=null}
  if(bridge){bridge.dispose();bridge=null}
 }
 function invalidate(){
  $('hint').textContent='';generation++;cancelAnimationFrame(pulse);pulse=0;clearTimeout(delay);delay=0;atlas=null;job=null
  clearFlat();$('atlas').textContent='Save 121 views ↓';$('atlas').disabled=false
 }
 function dispose(){
  live=false;clearTimeout(shed);clearTimeout(clearing);invalidate();clearShoots()
  world.remove(rock)
  for(const v of Object.values(models))v.geo.dispose()
  diagnostic?.dispose();material.dispose();surface.map.dispose()
 }
 function ensure(progressive=false){
  if(atlas)return Promise.resolve(atlas)
  if(job)return job
  const version=generation,current=()=>live&&version===generation
  $('atlas').disabled=true
  const start=performance.now()
  models.fine.bound=true
  job=bake({renderer:render,scene:world,source:probe,material:makeBake(),key,cfg,current,progress:n=>{
   $('atlas').textContent='Views · '+n+' of 121'
   $('hint').textContent='Turntable · '+n+' of 121'
  }}).then(result=>{
   if(result&&current()){
    loaded=progressive?performance.now():0
    atlas=result;atlas.ms=Math.round(performance.now()-start)
    $('hint').textContent=''
    $('atlas').textContent='121 views · ZIP ↓'
    draw()
   }
   return result
  }).catch(e=>{
   if(current())$('hint').textContent='Render failed · '+e.message
   console.error(e);return null
  }).finally(()=>{if(current()){$('atlas').disabled=false;job=null;const id=active;active='';releaseLater(id)}})
  return job
 }
 async function save(){
  const capture=await ensure()
  if(!live||!capture||capture!==atlas)return
  $('atlas').disabled=true
  const a=document.createElement('a')
  try{
   a.href=URL.createObjectURL(await archive(capture));a.download='Turntable-'+capture.recipe.rock+'-'+capture.recipe.seed+'.zip';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }finally{if(live)$('atlas').disabled=false}
 }
 function at(px,az=29.25,alt=16.5){
  const dist=major*render.domElement.height/(2*px*Math.tan(eye.fov*Math.PI/360))
  const a=az*Math.PI/180,b=alt*Math.PI/180
  controls.target.copy(center)
  eye.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(dist).add(center)
  eye.lookAt(center);eye.updateMatrixWorld();controls.update();draw()
 }
 function atMetres(target,az){
  // Keep the eye 1.65 m above ground. Solve for the requested distance
  // to the nearest point of the rock, rather than the centre of its box.
  const a=az==null?Math.atan2(eye.position.x,eye.position.z):az*Math.PI/180
  const p=new T.Vector3(),probe=r=>p.set(Math.sin(a)*r,eyeHeight,Math.cos(a)*r)
  let r=target+major*.46
  for(let n=0;n<10;n++){
   const residual=target-ruler.distance(probe(r))
   if(Math.abs(residual)<.0002)break
   r=Math.max(.15,r+residual)
  }
  controls.target.copy(center)
  eye.position.copy(probe(r));eye.lookAt(center);eye.updateMatrixWorld();controls.update();draw()
 }
 function human(){
  const span=Math.max(2.42,cfg.height*1.32,(Math.hypot(cfg.width,cfg.depth)+.55)*1.23/eye.aspect)
  const d=span/(2*Math.tan(eye.fov*Math.PI/360))
  const a=Math.atan2(eye.position.x,eye.position.z)
  const dx=Math.cos(a)*.16,dz=-Math.sin(a)*.16
  controls.target.set(-dx,Math.max(1,cfg.height*.50),-dz)
  eye.position.set(Math.sin(a)*d-dx,eyeHeight,Math.cos(a)*d-dz)
  eye.lookAt(controls.target);eye.updateMatrixWorld();controls.update();draw()
 }
 function atScore(target,az=30,alt=16){
  const a=az*Math.PI/180,b=alt*Math.PI/180
  const p=new T.Vector3(),v=new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b))
  const span=major*render.domElement.height/(2*Math.tan(eye.fov*Math.PI/360))
  let lo=0,hi=span/target
  for(let i=0;i<20;i++){
   const r=(lo+hi)*.5
   const gap=ruler.distance(p.copy(center).addScaledVector(v,r))
   if(projectedBudget(span/r,gap)>target)lo=r;else hi=r
  }
  at(span/hi,az,alt)
 }
 function show(transient,override){
  const d=eye.position.distanceTo(center)
  const measure=ruler.show(d)
  const px=major*render.domElement.height/(2*Math.max(d,.001)*Math.tan(eye.fov*Math.PI/360))
  const auto=$('lod').value==='auto'
  const stage=override??(auto?plan(px,measure.clearance):{from:$('lod').value,t:0})
  let lod=stage.from
  morph.value=['fine','half','ridge','mid','shelf','low'].includes(lod)?stage.t:0
  const wants=['detail','depth','card'].includes(lod)
  // Start collecting views while geometry still fills the screen.
  if((wants||auto&&stage.size<310)&&!transient){
   if(!atlas&&!job&&!delay)delay=setTimeout(()=>{delay=0;if(live)ensure(true)},110)
  }else if(delay){clearTimeout(delay);delay=0}
  const avail=!atlas||transient?0:auto&&loaded?ease((performance.now()-loaded)/300):1
  if(avail<1&&atlas&&!transient&&!pulse)pulse=requestAnimationFrame(()=>{pulse=0;if(live)draw()})
  const imagePart=avail*(wants?1:lod==='far'?stage.t:0)
  const crossing=imagePart>0&&imagePart<1
  const sprite=imagePart>0
  if(wants&&imagePart<1)lod='far'
  const micro=lod==='macro'&&cfg.moss>0
  if(micro){
   clearTimeout(clearing);clearing=0
   scale.value=auto?T.MathUtils.smoothstep(projectedBudget(px,measure.clearance),1400,1740):1
   grass()
  }else if(shoots&&!clearing)clearing=setTimeout(()=>{clearShoots();clearing=0},700)
  const shadow=lod+(micro?scale.value.toFixed(3):morph.value.toFixed(4))
  if(shadow!==shadowKey){key.shadow.needsUpdate=true;shadowKey=shadow}
  if(shoots)shoots.visible=micro
  rock.visible=!sprite
  let bytes=0,triangles=0,angle=''
  if(!sprite||crossing){
   const id=lod==='macro'?'fine':lod
   if(!models[id]){
    const g=lower(mesh,id)
    models[id]={geo:geology(g),g}
   }
   const {geo,g}=models[id]
   rock.geometry=geo;models[id].bound=true;releaseLater(id)
   bytes=geometryBytes({p:g.positions,i:g.indices,n:g.normals,c:geo.attributes.coarse.array});triangles=g.indices.length/3
  }else releaseLater(lod)
  if(sprite){
   const first=wants?stage.from:'detail'
   const next=!crossing&&stage.t>0?stage.to:null
   const signature=first+(next||'')+(crossing?'bridge':'')
   if(flat?.lod!==signature){
    clearFlat()
    if(crossing)bridge=patch()
    flat=impostor(atlas,first,next,bridge)
    flat.lod=signature;world.add(flat.plane)
   }
   const extent=px*atlas.side/major
   const f=flat.update(eye,crossing?imagePart:stage.t,extent)
   if(crossing)bridge.capture(render,world,eye,rock,center,extent)
   bytes+=flat.bytes+geometryBytes({p:flat.plane.geometry.attributes.position.array,n:flat.plane.geometry.attributes.normal.array,uv:flat.plane.geometry.attributes.uv.array,i:flat.plane.geometry.index.array})
   triangles+=2;angle=' · '+Math.round(f.az)+'° / '+Math.round(f.alt)+'°'
  }else if(flat)clearFlat()
  const moss=micro?tufts.indices.length/3:0
  if(moss){bytes+=geometryBytes(tufts);triangles+=moss}
  const progress=crossing?imagePart:wants?(sprite?stage.t:0):morph.value
  const transition=progress>0?(crossing?(wants?stage.from:'detail'):stage.to):null
  stats={...measure,morph:morph.value,progress,transition,imagePart,score:stage.size,fieldBytes:surface.bytes,limit:triangleLimit(cfg),px:Math.round(px),lod,bytes,triangles,moss,angle,atlasCPU:atlas?atlas.bytes.length+atlas.mid.length+atlas.mini.length:0,bakeMs:atlas?.ms,geoCPU:Object.values(models).reduce((v,a)=>v+geometryBytes(a.g),tufts?geometryBytes(tufts):0)}
  $('cache').textContent='Fixed surface · '+format(surface.bytes)+(atlas?' · Impostors in RAM '+format(stats.atlasCPU):'')
  $('count').textContent=(render.backend.isWebGPUBackend?'WebGPU':'WebGL 2')+' · '+names[lod]+' · '+triangles.toLocaleString('en-US')+' triangles'
  $('readout').textContent=names[lod]+(transition?' → '+names[transition]+' '+Math.round(progress*100)+' %':'')+angle+' · '+stats.px+' px · '+format(bytes)+(sprite?'':' · '+moss.toLocaleString('en-US')+' moss triangles')+' · Center '+d.toFixed(2)+' m'
 }
 return {dispose,invalidate,save,show,at,atMetres,atScore,pigment,human,ensure,probe,leaves:()=>tufts||grow(mesh),stats:()=>stats}
}
