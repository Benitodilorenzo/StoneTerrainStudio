import {walker} from './begehung.mjs'
import * as T from 'three/webgpu'
import {OBJExporter} from 'three/addons/exporters/OBJExporter.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {freeGroup,make,recipe} from './studien.mjs'
import {groundSkin,geometry} from './naturlicht.mjs'
import {herbs} from './bewuchs.mjs'
import {earthwork} from './gelaende.mjs'
import {imprints,fromStrokes} from './tritt.mjs'
import {clamp} from './reliefraum.mjs'
import {distanceTo} from './gelaende.mjs'
import {makeNature} from './naturbau.mjs'
import {cachePool,surroundAtlas,readArchive} from './bauatlas.mjs'
import {footprint,world,mm,extent} from './hofplan.mjs'
export function scenario(plan){
 if(plan.kind==='well')return {...recipe('wall',plan.style),...plan,site:true}
 const cfg={...recipe('wall','plan'),site:true,plan,depth:plan.thickness}
 for(const k of ['height','wear','seed','light','wet','moss','rock','block','life','rise'])cfg[k]=plan[k]
 return cfg
}
const V=(...a)=>new T.Vector3(...a),rad=Math.PI/180
const dispose=m=>{if(!m)return;m.removeFromParent();m.geometry.dispose();m.material.dispose()}
export async function buildScene(area,onDraw){
 const stage=new T.Scene(),eye=new T.PerspectiveCamera(36,1,.041,3600),ortho=new T.OrthographicCamera(-12,12,12,-12,.03,600)
 const renderer=new T.WebGPURenderer({antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65))
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.094
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 await renderer.init()
 const canvas=renderer.domElement,ray=new T.Raycaster(),flat=new T.Plane(V(0,1,0),0)
 // The far card still has the matching caster on the auxiliary layer.
 ray.layers.enable(31)
 area.prepend(canvas);canvas.tabIndex=0;canvas.setAttribute('aria-label','3D site')
 const env=await new HDRLoader().loadAsync('data:application/octet-stream;base64,'+media['forest_slope.hdr'])
 env.mapping=T.EquirectangularReflectionMapping;stage.environment=env
 stage.environmentIntensity=.603
 const haze=new T.FogExp2(0xb7b9a2,.0049)
 stage.fog=haze
 const sun=new T.DirectionalLight(0xffe6bd,3.349),dir=V(-.725,.491,.541).normalize()
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.autoUpdate=false
 sun.shadow.bias=-.00015;sun.shadow.normalBias=.016;sun.shadow.radius=2
 stage.add(sun,sun.target)
 const pool=cachePool(),objGPU=new Map(),tmp=V(),localEye={position:V(),fov:36}
 let camera=eye,mode='orbit',W,H,running=false,ground=null,green=null,pad=null,land=null,scenePlan=null,dirty=true,lock=-1
 let lastOrbit=null,lastStanding=null,initialView=true
 const controls=new OrbitControls(eye,canvas)
 controls.mouseButtons={LEFT:null,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}
 controls.minDistance=.46;controls.maxDistance=2600;controls.maxPolarAngle=Math.PI*.493
 controls.screenSpacePanning=false;controls.enableDamping=false
 let startTarget=V(-.36,1.49,1.05)
 const standard=()=>{
  const aspect=W/H,k=Math.max(1,1.14/aspect)
  eye.position.copy(startTarget).add(V(-14.63,12.328,17.74).multiplyScalar(k))
  eye.fov=36;eye.updateProjectionMatrix();controls.target.copy(startTarget);controls.update()
 }
 const metrics=()=>{
  const items=[]
  for(const [id,b] of objGPU){
   let triangles=0,full=0,extras=0,draws=0
   const lods=[]
   for(const m of b.root.children){
    if(!m.geometry)continue
    const l=m.userData.lod?.metrics(),n=l?.total??(m.geometry.index?.count??m.geometry.attributes.position.count)/3
    if(l)lods.push(l)
    if(m.userData.asset)full+=n
    if(!m.visible)continue
    draws++
    if(m.userData.asset)triangles+=l?.visible??n;else extras+=n
   }
   const view=b.atlas?.info()
   if(mode==='plan'&&['wall','house'].includes(b.kind)){triangles=draws=extras=0}
   const shadowOnly=view&&view.state!=='mesh'
   const shadowSource=shadowOnly?triangles:0
   if(shadowOnly&&mode!=='plan'){
    if(view.state==='bridge'){triangles+=2;draws++}
    else {triangles=2;extras=0;draws=1}
   }
   items.push({id,y:b.root.position.y,full,triangles,extras,draws,shadowSource,lods,view})
  }
  return {mode,items,cache:pool.stats(),footmarks:land?.active?.detail,terrain:ground?.geometry.index.count/3||0,growth:(green?.geometry.index.count||0)/3,triangles:renderer.info.render.triangles,draws:renderer.info.render.drawCalls,camera:camera.position.toArray(),target:mode==='plan'?[ortho.position.x,0,ortho.position.z]:controls.target.toArray()}
 }
 function render(){
  if(!W||!ground)return
  camera.updateMatrixWorld()
  const resolution=canvas.height
  // Keep the inspection bench readable at 20 px, regardless of scene scale.
  haze.density=Math.min(.0049,.114/Math.max(1,camera.position.distanceTo(controls.target)))
  for(const b of objGPU.values()){
   const node=b.root
   localEye.position.copy(camera.position)
   if(mode==='plan'){
    localEye.position.set(node.position.x,node.position.y+(ortho.top-ortho.bottom)/ortho.zoom/2.0/Math.tan(18*rad),node.position.z)
   }
   node.worldToLocal(localEye.position)
   localEye.fov=mode==='plan'?36:eye.fov
   const was=node.visible
   if(b.update?.(localEye,resolution,lock>=0?lock:-1))dirty=true
   b.atlas?.update(camera,resolution,lock===-2?'image':lock===-1?'auto':'mesh')
   if(mode==='plan'&&['wall','house'].includes(b.kind))node.visible=false
   if(node.visible!==was)dirty=true
  }
  if(dirty)sun.shadow.needsUpdate=true
  renderer.render(stage,camera);dirty=false
  onDraw?.()
 }
 function paint(shadow=false){
  if(shadow)dirty=true
  if(running)return
  running=true;requestAnimationFrame(()=>{running=false;render()})
 }
 const walk=walker({canvas,eye,controls,mode:()=>mode,layout:()=>scenePlan,sample:(x,z)=>sample(x,z),paint,blocked:()=>document.body.dataset.ready!=='yes'})
 controls.addEventListener('change',()=>paint())
 controls.addEventListener('start',()=>{initialView=false})
 function resize(){
  const before=eye.aspect
  W=area.clientWidth;H=area.clientHeight
  if(!W||!H)return
  renderer.setSize(W,H,false)
  eye.aspect=W/H;eye.updateProjectionMatrix()
  ortho.left=-12*W/H;ortho.right=12*W/H;ortho.updateProjectionMatrix()
  if(mode==='orbit'&&initialView)standard()
  else if(before>0){
   const ratio=Math.max(1,1.14/eye.aspect)/Math.max(1,1.14/before)
   if(mode==='orbit'){
    eye.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);controls.update()
   }else if(lastOrbit){
    const t=lastOrbit.target
    lastOrbit.eye.sub(t).multiplyScalar(ratio).add(t)
   }
  }
  if(mode==='plan'){
   ortho.zoom=initialView?.945*Math.min(1,W/H):clamp(ortho.zoom*Math.min(1,W/H)/Math.min(1,before),.19,16)
   ortho.updateProjectionMatrix()
  }
  paint()
 }
 resize();new ResizeObserver(resize).observe(area)
 standard()
 function swap(modeName,center,extent=0){
  if(mode==='orbit')lastOrbit={eye:eye.position.clone(),target:controls.target.clone()}
  if(mode==='stand')lastStanding={eye:eye.position.clone(),target:controls.target.clone()}
  mode=modeName
  dirty=true
  stage.fog=mode==='plan'?null:haze
  for(const [id,b] of objGPU)b.root.visible=mode!=='plan'||!['wall','house'].includes(b.kind)
  if(center)initialView=false
  camera=mode==='plan'?ortho:eye;controls.object=camera
  controls.enableRotate=mode==='orbit'
  controls.enablePan=controls.enableZoom=mode!=='stand'
  controls.mouseButtons.RIGHT=mode==='plan'?T.MOUSE.PAN:T.MOUSE.ROTATE
  controls.minPolarAngle=mode==='plan'?0:mode==='stand'?Math.PI*.242:.013
  controls.maxPolarAngle=mode==='plan'?0:mode==='stand'?Math.PI*.779:Math.PI*.493
  controls.maxDistance=mode==='plan'?400:2600
  controls.screenSpacePanning=mode==='plan'
  if(mode==='plan'){
   const [x,z]=center??[0,0]
   ortho.up.set(0,0,-1);ortho.position.set(x,101,z);controls.target.set(x,0,z)
   // OrbitControls uses its original Y-up frame. Clamp to a horizontal zenith.
   ortho.zoom=extent?Math.min(2.6,16*Math.min(1,W/H)/extent):Math.min(1,W/H)*.945
   ortho.updateProjectionMatrix()
   controls.minZoom=.19;controls.maxZoom=16
   ortho.lookAt(x,0,z)
  }else if(mode==='stand'){
   eye.fov=54;eye.updateProjectionMatrix()
   if(lastStanding&&!center&&walk.free(lastStanding.eye.x,lastStanding.eye.z)){eye.position.copy(lastStanding.eye);controls.target.copy(lastStanding.target);walk.align()}
   else{
    const [x,z]=center||[-.58,1.19],d=extent?extent*.785+1.35:5.258
    let stood=false
    for(const scale of [1,.75,.49,1.18,.32])for(let i=0;i<16&&!stood;i++){
     const a=-.54+i*.392699
     stood=walk.stand(x+d*scale*Math.sin(a),z+d*scale*Math.cos(a),x,z)
    }
    if(!stood){eye.position.set(x-d*.556,1.62,z+d*.918);controls.target.set(x,1.73,z);walk.align()}
   }
  }else{
   eye.fov=36;eye.updateProjectionMatrix()
   if(center){
    const [x,z]=center,k=Math.max(1.69,extent)*Math.max(1,1.13*H/W)
    controls.target.set(x,sample(x,z).height+k*.179,z)
    eye.position.copy(controls.target).add(V(-1.031,.821,1.429).multiplyScalar(k))
   }else if(lastOrbit){eye.position.copy(lastOrbit.eye);controls.target.copy(lastOrbit.target)}
   else standard()
  }
  camera.updateProjectionMatrix();controls.update();paint()
 }
 function selectedCamera(o,name=mode){
  const bb=extent(footprint(o.plan).map(p=>world(o,p)))
  swap(name,bb.center,Math.max(...bb.size,o.plan.height))
 }
 const sample=(x,z)=>{const a={};(land?.active??land?.bed)?.sample(x,z,a);return a}
 function position(id,x,z,yaw,level=sample(x,z).height-(objGPU.get(id)?.root.userData.sink??0)){
  const node=objGPU.get(id)?.root
  if(!node)return
  node.position.set(x,level,z);node.rotation.y=-yaw*rad
  node.updateMatrixWorld();paint(true)
 }
 function updateFloor(){
  const g=ground.geometry
  const mesh=land.active
  if(mesh.positions!==g.attributes.position.array){
   ground.geometry=geometry(mesh);g.dispose()
   paint(true);return
  }
  g.attributes.position.needsUpdate=true;g.attributes.soil.needsUpdate=true
  g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox()
  paint(true)
 }
 function grade(data,rayOnly=false){
  pad=land.grade(data.items)
  const marks=fromStrokes(data.strokes)
  if(land.preview)marks.push(...land.temporary)
  land.active=imprints(land.config,land.bed,marks)
  updateFloor()
  for(const o of data.items)position(o.id,o.x,o.z,o.yaw,pad.heights.get(o.id))
  if(mode==='stand')walk.align()
  if(rayOnly)return
  dispose(green);green=herbs(land.config,land.active)
  if(green){green.name='Ground cover';green.receiveShadow=true;stage.add(green)}
 }
 async function install(data){
  const work=[],ids=new Set(data.items.map(o=>o.id)),changes=new Set(),pending=new Map()
  const landKey=JSON.stringify(data.ground),editKey=JSON.stringify(data.strokes)
  let nextFloor,newLand
  try{
   for(const o of data.items){
    const hash=JSON.stringify(o.plan)
    const prev=objGPU.get(o.id)
    if(prev?.key===hash)continue
    const b=o.plan.recipe?await makeNature(o.plan,dir):await make(scenario(o.plan),null,[],dir)
    b.key=hash;b.kind=o.plan.kind;b.root.visible=mode!=='plan'||!['wall','house'].includes(b.kind);b.root.userData.id=o.id
    pending.set(o.id,b);changes.add(o.id);work.push(b)
   }
   if(!land||land.key!==landKey){
    const profile={mode:'ground',...data.ground,marked:true}
    const {mat,read}=await groundSkin(profile)
    newLand=earthwork(data.ground,read)
    newLand.key=landKey
    nextFloor=new T.Mesh(geometry(imprints(newLand.config,newLand.bed,[])),mat);nextFloor.receiveShadow=true;nextFloor.name='Building site'
   }
  }catch(e){work.forEach(b=>freeGroup(b.root));dispose(nextFloor);throw e}
  if(nextFloor){
   dispose(ground);ground=nextFloor;land=newLand;stage.add(ground)
  }
  for(const [key,b] of objGPU)if(!ids.has(key)||changes.has(key)){
   b.atlas?.dispose();b.root.removeFromParent();freeGroup(b.root);objGPU.delete(key)
  }
  for(const [id,b] of pending){objGPU.set(id,b);stage.add(b.root)}
  if(land.strokes!==editKey||land.preview){
   land.reset()
   for(const s of data.strokes)land.apply(s)
   land.strokes=editKey;land.preview=false;land.temporary=[]
  }
  scenePlan=data
  const a=data.light*rad,span=data.ground.size*.735
  dir.set(-.977*Math.cos(a),Math.sin(a),.212*Math.cos(a)).normalize()
  sun.position.copy(dir).multiplyScalar(2.21*span)
  Object.assign(sun.shadow.camera,{top:span,bottom:-span,left:-span,right:span,near:.01,far:4.7*span})
  sun.shadow.camera.updateProjectionMatrix()
  for(const o of data.items){
   const b=objGPU.get(o.id)
   if(!b.atlas)b.atlas=surroundAtlas({root:b.root,renderer,scene:stage,sun,plan:o.plan,pool,draw:()=>paint(),change:()=>onDraw?.()})
  }
  grade(data)
  render()
 }
 function point(x,z){
  tmp.set(x[0],x[1],x[2]).project(camera)
  return [mm(.5*W*(1+tmp.x)),mm(.5*H*(1-tmp.y)),tmp.z]
 }
 function cast(x,y){
  ray.setFromCamera({x:2*x/W-1,y:1-2*y/H},camera)
 }
 function groundAt(x,y,level=null){
  cast(x,y)
  const {origin:o,direction:d}=ray.ray
  if(level!==null){
   if(Math.abs(d.y)<.0001)return null
   const t=(level-o.y)/d.y
   if(t<0)return null
   const hit=ray.ray.at(t,tmp)
   return [mm(hit.x),mm(hit.z)]
  }
  if(Math.abs(d.y)<.22){
   const hit=ray.intersectObject(ground,false)[0]
   return hit?[hit.point.x,hit.point.z]:null
  }
  const v=ray.ray.intersectPlane(flat,tmp)
  if(!v)return null
  {
   for(let j=0;j<4;j++){
    const t=(sample(v.x,v.z).height-o.y)/d.y
    ray.ray.at(t,v)
   }
  }
  return [mm(v.x),mm(v.z)]
 }
 // Intersect the actual edited surface once at stroke start. A height
 // iteration from y=0 can jump between opposite sides of a steep hollow.
 function brushAt(x,y,objects=false){
  if(mode==='plan')return {point:groundAt(x,y,0)}
  cast(x,y)
  const surface=ray.intersectObject(ground,false)[0]
  let hit=objects?pick(x,y):null
  if(hit&&surface&&camera.position.distanceTo(tmp.fromArray(hit.point))>surface.distance+.025)hit=null
  return {point:surface&&[surface.point.x,surface.point.z],hit}
 }
 function wallAt(x,y,a,b){
  if(mode==='plan')return groundAt(x,y,0)
  cast(x,y)
  const n=V(a[1]-b[1],0,b[0]-a[0]).normalize()
  if(Math.abs(n.dot(ray.ray.direction))<.035)return null
  const p=ray.ray.intersectPlane(new T.Plane(n,-n.x*a[0]-n.z*a[1]),tmp)
  return p?[p.x,p.z]:null
 }
 function pick(x,y,cut){
  if(mode==='plan'){
   const [u,v]=groundAt(x,y,0)
   let found=null,closest=Infinity
   for(const o of scenePlan.items){
    if(cut&&o.id!==cut)continue
    const d=distanceTo(footprint(o.plan).map(p=>world(o,p)),u,v,o.plan.kind!=='wall')
    if(d<(o.plan.thickness||.16)*.5+.138&&d<closest){found={id:o.id,point:[u,0,v]};closest=d}
   }
   return found
  }
  cast(x,y)
  const meshes=[]
  for(const {root} of objGPU.values())for(const m of root.children)if(m.visible&&m.isMesh&&m.userData.asset)meshes.push(m)
  const hit=ray.intersectObjects(meshes,false).find(a=>!cut||a.object.parent.userData.id===cut)
  return hit&&{id:hit.object.parent.userData.id,point:hit.point.toArray(),face:hit.face.normal.clone().transformDirection(hit.object.matrixWorld).toArray()}
 }
 function markAt(x,y,at,n){
  cast(x,y)
  const normal=V(...n).normalize()
  if(Math.abs(normal.dot(ray.ray.direction))<.095)return null
  const p=ray.ray.intersectPlane(new T.Plane(normal,-normal.dot(V(...at))),tmp)
  return p?.toArray()||null
 }
 function preview(stroke,anchorY){
  const level=land.apply(stroke,anchorY)
  land.preview=true;land.temporary.push(...fromStrokes([stroke]))
  grade(scenePlan,true)
  if(green)green.visible=false
  return level
 }
 const reset=()=>{lastStanding=lastOrbit=null;swap('orbit');initialView=true;standard();paint()}
 const alignment=(id)=>pad?.heights.get(id)??0
 function tumble(id){
  const node=objGPU.get(id)
  if(!node||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const falls=node.root.children.map(m=>m.geometry?.userData.fall).filter(Boolean)
  if(!falls.length)return
  const start=performance.now()
  function frame(t){
   if(objGPU.get(id)!==node)return
   const age=Math.max(0,(t-start)*.001)
   let active=false
   for(const drop of falls)active=drop(age)||active
   dirty=true;render()
   if(active)requestAnimationFrame(frame)
  }
  frame(start)
 }
 const positionCamera=(p,t)=>{swap('orbit');initialView=false;eye.position.set(...p);controls.target.set(...t);controls.update();render()}
 const named=(id)=>objGPU.get(id)
 const remote=id=>{
  const atlas=named(id)?.atlas
  if(!atlas)throw Error('No object selected.')
  return atlas
 }
 function viewSize(id,px=96,az=27,alt=7){
  const b=named(id),box=remote(id).box,c=b.root.localToWorld(box.origin.clone())
  const d=box.side*b.root.scale.x*canvas.height/(2*px*Math.tan(36*rad*.5)),a=az*rad,w=alt*rad
  const p=V(Math.sin(a)*Math.cos(w),Math.sin(w),Math.cos(a)*Math.cos(w)).multiplyScalar(d).add(c)
  positionCamera(p.toArray(),c.toArray())
 }
 function obj({id,terrain=!id}={}){
  if(id&&!objGPU.has(id))throw Error('No geometry for this ID.')
  const whole=new T.Group()
  function append(src,name){
   if(!src?.geometry)return
   src.updateWorldMatrix(true,false)
   const g=src.userData.lod?.full()||src.geometry
   const mesh=new T.Mesh(g,src.material)
   mesh.matrixAutoUpdate=false;mesh.matrix.copy(src.matrixWorld)
   mesh.name=name.replace(/[^a-zA-Z0-9._-]+/g,'_')
   whole.add(mesh)
  }
  if(terrain)append(ground,'Building site')
  for(const [key,b] of objGPU)if(!id||key===id){
   b.root.children.filter(m=>m.userData.asset).forEach(m=>append(m,key+'_'+m.name))
  }
  if(!whole.children.length)throw Error('No geometry selected for export.')
  whole.updateMatrixWorld(true)
  const file=new Blob([new OBJExporter().parse(whole)],{type:'text/plain'})
  whole.clear();return file
 }
 return {obj,walk,tumble,install,canvas,controls,render,paint,viewSize,remote,readArchive,scene:stage,renderer,sun,named,metrics,sample,position,groundAt,brushAt,wallAt,point,pick,markAt,preview,swap,selectedCamera,reset,positionCamera,alignment,
  mode:()=>mode,eye:()=>camera,lock:n=>{lock=n;paint(true)},map:()=>land}
}
