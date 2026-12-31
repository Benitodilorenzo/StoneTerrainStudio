import * as T from 'three/webgpu'
import {output,positionView,vec4} from 'three/tsl'
import {unzipSync,strFromU8} from 'three/addons/libs/fflate.module.js'
import {archive,bleed,impostor,pack,shrink} from './atlas.mjs'
import {patch} from './transition.mjs'
import {clamp,smooth} from './reliefraum.mjs'
const V=(...v)=>new T.Vector3(...v),rad=Math.PI/180
export const format='anderswelt-building-atlas-1'
export const coverage=[[16,-10],[36,0],[32,12],[27,26],[20,43],[12,64],[1,90]]
const grid=12
export const views=coverage.flatMap(([n,alt])=>Array.from({length:n},(_,i)=>{
 const az=i*360/n,a=az*rad,b=alt*rad
 const face=V(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)),right=V(Math.cos(a),0,-Math.sin(a))
 return {az,alt,face,right,up:V().crossVectors(face,right)}
})).map((v,index)=>({...v,index,col:index%grid,row:Math.floor(index/grid)}))
function bounds(root){
 const box=new T.Box3()
 for(const obj of root.children)if(obj.userData.asset&&obj.geometry){
  const g=obj.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  obj.updateMatrix()
  box.union(g.boundingBox.clone().applyMatrix4(obj.matrix))
 }
 if(box.isEmpty())throw Error('Select a structure for distant views.')
 const origin=box.getCenter(V()),dimensions=box.getSize(V()),major=Math.max(...dimensions.toArray())
 const side=dimensions.length()*1.049
 return {origin,major,side,dimensions}
}
export function archiveInfo(a){
 return {format,views:a.views.length,byteSize:a.bytes.length+a.mid.length+a.mini.length,tile:a.tile,grid,size:a.size,side:a.side,origin:a.origin.toArray(),coverage,ms:a.ms}
}
function keyFor(plan,root,sun){
 const light=sun.position.clone().sub(sun.target.position).normalize().applyQuaternion(root.quaternion.clone().invert())
 return {plan,surfaceRevision:plan.covering==='thatch'?7:6,light:light.toArray().map(n=>Math.round(n*1e5)/1e5),strength:sun.intensity,colour:sun.color.getHex()}
}
function materialFor(orig,side,dist){
 // Source textures are immutable while the packed relief and lighting
 // may be shared by multiple objects. Do not copy their CPU image buffers.
 const mat=new T.MeshStandardNodeMaterial()
 for(const k of ['color','emissive','roughness','metalness','map','aoMap','normalMap','side','vertexColors','flatShading','opacity','colorNode','aoNode','roughnessNode','metalnessNode','normalNode','positionNode','emissiveNode','opacityNode'])if(orig[k]!==undefined)mat[k]=orig[k]
 mat.fog=false
 mat.outputNode=vec4(output.rgb.mul(.5).max(0).sqrt(),positionView.z.add(dist).div(side).add(.5).clamp(.004,1))
 return mat
}
async function bakeBuilding(ctx){
 const {root,renderer,scene,params,current,progress,box}=ctx
 const {origin,side}=box,dist=2*side
 const tile=256,size=tile*grid,bytes=new Uint8Array(size*size*4)
 const stage=new T.Scene(),start=performance.now()
 stage.environment=scene.environment;stage.environmentIntensity=scene.environmentIntensity
 const light=new T.DirectionalLight(params.colour,params.strength)
 light.position.copy(origin).addScaledVector(V(...params.light).normalize(),dist)
 light.target.position.copy(origin);light.castShadow=true;light.shadow.autoUpdate=false;light.shadow.needsUpdate=true
 const span=.531*side
 Object.assign(light.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.01,far:4*side})
 light.shadow.camera.updateProjectionMatrix();light.shadow.mapSize.set(1024,1024)
 light.shadow.bias=-.00015;light.shadow.normalBias=.0011*span;light.shadow.radius=2
 stage.add(light,light.target)
 const models=[]
 const rt=new T.RenderTarget(size,tile,{type:T.UnsignedByteType,generateMipmaps:false})
 const camera=new T.OrthographicCamera(-side*.5,side*.5,side*.5,-side*.5,.01,4*side)
 const prevColor=new T.Color()
 try{
  for(const src of root.children){
   if(!src.userData.asset||!src.geometry)continue
   const lod=src.userData.lod,owner=lod?.full()||src.geometry
   // Detach CPU attributes. Disposing an offscreen render must leave the
   // live draw buffers intact even if it is cancelled midway.
   const g=new T.BufferGeometry()
   for(const [k,a] of Object.entries(owner.attributes))g.setAttribute(k,a.clone())
   g.setIndex(owner.index?.clone()||null)
   const obj=new T.Mesh(g,materialFor(src.material,side,dist))
   obj.position.copy(src.position);obj.quaternion.copy(src.quaternion);obj.scale.copy(src.scale)
   obj.castShadow=src.castShadow;obj.receiveShadow=src.receiveShadow
   stage.add(obj);models.push(obj)
  }
  for(let off=0;off<views.length;off+=grid){
   if(!current())return null
   const target=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha()
   renderer.getClearColor(prevColor)
   try{
    renderer.setClearColor(0,0)
    renderer.setRenderTarget(rt)
    for(let i=off;i<off+grid;i++){
     const f=views[i]
     camera.position.copy(origin).addScaledVector(f.face,dist)
     camera.up.copy(f.up);camera.lookAt(origin)
     rt.viewport.set(f.col*tile,0,tile,tile)
     renderer.autoClear=i===off
     renderer.render(stage,camera)
    }
   }finally{
    renderer.setRenderTarget(target);renderer.autoClear=auto;renderer.setClearColor(prevColor,alpha)
   }
   const row=await renderer.readRenderTargetPixelsAsync(rt,0,0,size,tile)
   if(!current())return null
   const dest=off*tile*tile*4
   if(renderer.backend.isWebGPUBackend)bytes.set(row,dest)
   else for(let j=0;j<tile;j++)bytes.set(row.subarray((tile-j-1)*size*4,(tile-j)*size*4),dest+j*size*4)
   progress(off+grid)
   await new Promise(resolve=>requestAnimationFrame(resolve))
  }
  const mid=shrink(bytes,size),mini=shrink(mid,size/2)
  bleed(bytes,size);bleed(mid,size/2);bleed(mini,size/4)
  return {format,recipe:params,tile,size,origin,side,views,bytes:pack(bytes,tile,grid),mid:pack(mid,tile/2,grid),mini:pack(mini,tile/4,grid),ms:Math.round(performance.now()-start)}
 }finally{
  for(const obj of models){obj.material.dispose();obj.geometry.dispose()}
  light.shadow.dispose();rt.dispose();stage.clear()
 }
}
export function readArchive(packed){
 const files=unzipSync(packed,{filter:f=>['views.json','detail.rgba','depth.rgba','far.rgba'].includes(f.name)&&f.originalSize<=37748736})
 const info=JSON.parse(strFromU8(files['views.json']))
 if(info.format!==format||info.grid!==grid||info.tile!==256||info.frames.length!==144||!Number.isFinite(info.sideMetres)||info.sideMetres<=0)throw Error('Invalid structure atlas.')
 if(!Array.isArray(info.origin)||info.origin.length!==3||!info.origin.every(Number.isFinite))throw Error('Missing structure center.')
 // Keep the 12 x 12 atlas tied to the exact camera convention used by
 // the sampler, even for an externally prepared project archive.
 if(!Array.isArray(info.frames)||views.some(({index,col,row,az,alt})=>{
  const f=info.frames[index]
  return !f||f.index!==index||f.col!==col||f.row!==row||!Number.isFinite(f.az)||!Number.isFinite(f.alt)||Math.abs(az-f.az)>.00001||Math.abs(alt-f.alt)>.00001
 }))throw Error('The 144 viewing directions do not match this structure.')
 const pixels=(k,w)=>{
  if(files[k]?.length!==4*w*w*grid*grid)throw Error('Invalid image size in '+k)
  return pack(files[k],w,grid)
 }
 return {format,recipe:info.recipe,tile:256,size:3072,side:info.sideMetres,origin:V(...info.origin),views,bytes:pixels('detail.rgba',256),mid:pixels('depth.rgba',128),mini:pixels('far.rgba',64),ms:0}
}
function viewInWorld(atlas,root){
 const spin=root.quaternion
 const rotate=v=>v.clone().applyQuaternion(spin)
 return {...atlas,side:atlas.side*root.scale.x,origin:root.localToWorld(atlas.origin.clone()),views:atlas.views.map(v=>({...v,face:rotate(v.face),up:rotate(v.up),right:rotate(v.right)}))}
}
export function cachePool(limit=88*1048576){
 const map=new Map(),jobs=new Map(),listeners=new Map()
 let lane=Promise.resolve()
 const blocked=new Map()
 const cost=a=>a.bytes.length+a.mid.length+a.mini.length
 const used=()=>Array.from(map.values()).reduce((v,a)=>v+cost(a),0)
 const busy=k=>[...(listeners.get(k)||[])].some(item=>item.visible())
 function bind(hash,item){
  if(!listeners.has(hash))listeners.set(hash,new Set())
  const group=listeners.get(hash)
  group.add(item)
  return ()=>{group.delete(item);if(!group.size)listeners.delete(hash)}
 }
 function keep(hash,data,optional=false){
  if(map.has(hash))data=map.get(hash)
  map.delete(hash)
  let total=used()+cost(data)
  for(const [k,a] of map){
   if(total<=limit)break
   if(busy(k))continue
   total-=cost(a);map.delete(k)
   for(const listener of [...(listeners.get(k)||[])])listener.release()
  }
  // An explicit export can temporarily exceed the idle budget. Automatic
  // viewing can retain the section meshes if all other images are in use.
  if(optional&&total>limit){
   blocked.set(hash,cost(data))
   if(blocked.size>96)blocked.delete(blocked.keys().next().value)
   return null
  }
  blocked.delete(hash);map.set(hash,data)
  return data
 }
 const available=hash=>map.has(hash)||used()+(blocked.get(hash)??4194304)<=limit||[...map.keys()].some(k=>!busy(k))
 function fetch(hash,doit,optional=false){
  if(map.has(hash))return Promise.resolve(keep(hash,map.get(hash)))
  if(jobs.has(hash))return jobs.get(hash)
  const promise=lane.then(()=>optional&&!available(hash)?null:doit()).then(v=>v?keep(hash,v,optional):null).finally(()=>jobs.delete(hash))
  jobs.set(hash,promise);lane=promise.catch(()=>{})
  return promise
 }
 return {fetch,keep,bind,available,stats:()=>({entries:map.size,working:jobs.size,limit,memory:used(),active:[...map.keys()].filter(busy).length})}
}
export function surroundAtlas({root,renderer,scene,sun,plan,pool,draw,change=()=>{}}){
 const box=bounds(root),{side,origin}=box,worldOrigin=V()
 let job=null,atlas=null,flat=null,bridge=null,clock=0,delay=0,retire=0,unbind=null,waitForSpace=false
 const clip=new T.Frustum(),pv=new T.Matrix4(),vol=new T.Sphere(worldOrigin,side*root.scale.x*.5)
 let loaded=0,owner='',state='mesh',status='',capture=0,progress=0,live=true,failed=false,direction=-1,liveState={}
 const keys=()=>({...keyFor(plan,root,sun),environment:scene.environmentIntensity})
 // Layer 31 participates only in the cached sun depth pass. Keep the
 // same caster during the last crossfade and for subsequent sun updates.
 const masks=new Map(root.children.filter(m=>m.isMesh&&m.userData.asset).map(m=>[m,m.layers.mask]))
 sun.shadow.camera.layers.enable(31)
 let shadowOnly=false
 function shadowPass(on){
  if(shadowOnly===on)return
  shadowOnly=on
  for(const [m,mask] of masks)m.layers.mask=on?1<<31:mask
 }
 function clearFlat(){
  clearTimeout(retire);retire=0
  if(flat){flat.plane.removeFromParent();flat.dispose();flat=null}
  if(bridge){bridge.dispose();bridge=null}
  state='mesh'
 }
 function invalidate(){
  clock++;clearTimeout(delay);delay=0;clearFlat();unbind?.();unbind=null;atlas=null;job=null;waitForSpace=false;owner='';progress=0;status='';capture=0;loaded=0;failed=false
  shadowPass(false)
  if(live)root.visible=true
 }
 function link(a,hash,immediate=false){
  if(!a)return null
  owner=hash;atlas=a;progress=144;waitForSpace=false
  unbind=pool.bind(hash,{visible:()=>shadowOnly,release:invalidate})
  loaded=immediate?0:performance.now()
  change();draw()
  return a
 }
 function ensure(immediate=false,optional=false){
  if(!live)return Promise.resolve(null)
  const params=keys(),version=JSON.stringify(params)
  if(owner&&owner!==version)invalidate()
  if(atlas)return Promise.resolve(atlas)
  if(job)return job
  clearTimeout(delay);delay=0
  owner=version;const token=++clock,current=()=>live&&token===clock
  progress=0;failed=false;status=''
  const report=n=>{if(current()){progress=n;change()}}
  job=pool.fetch(version,()=>bakeBuilding({root,renderer,scene,sun,params,box,current,progress:report}),optional).then(a=>{
   if(!current())return null
   if(!a&&optional){waitForSpace=true;owner='';progress=0;status='Geometry · Image memory in use'}
   return link(a,version,immediate)
  }).catch(e=>{if(current()){failed=true;status=e.message;console.error(e)}return null}).finally(()=>{if(current()){job=null;change()}})
  return job
 }
 function update(eye,resolution,setting='auto'){
  const pos=root.localToWorld(worldOrigin.copy(origin))
  const distance=eye.position.distanceTo(pos)
  const px=eye.isPerspectiveCamera?side*root.scale.x*resolution/(2*Math.max(distance,.01)*Math.tan(eye.fov*rad*.5)):Infinity
  const hash=(job||atlas)?JSON.stringify(keys()):''
  if(owner&&hash!==owner)invalidate()
  const visible=eye.isPerspectiveCamera&&clip.setFromProjectionMatrix(pv.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse),eye.coordinateSystem).intersectsSphere(vol)
  if(visible&&((px<213&&setting==='auto')||setting==='image')){
   if(waitForSpace&&pool.available(JSON.stringify(keys())))waitForSpace=false
   if(!job&&!delay&&!atlas&&!failed&&(!waitForSpace||setting==='image'))delay=setTimeout(()=>{delay=0;if(live)ensure(false,setting==='auto')},185)
  }else if(delay){clearTimeout(delay);delay=0}
  const elapsed=loaded?smooth(0,362,performance.now()-loaded):1
  const t=atlas&&visible?(setting==='image'?1:setting==='auto'?1-smooth(112,164,px):0)*elapsed:0
  liveState={distance,extent:px,blend:t}
  if(t>0&&elapsed<1)draw()
  if(t<=0){
   if(flat){flat.plane.visible=false;if(!retire)retire=setTimeout(clearFlat,510)}
   shadowPass(false);root.visible=true;direction=-1;return false
  }
  clearTimeout(retire);retire=0
  const mixed=t<1
  const type=mixed?'bridge':px>=87?'detail':px>57?'detail-depth':px>=35?'depth':px>22?'depth-card':'card'
  if(type!==state||!flat){
   clearFlat()
   if(mixed)bridge=patch(256)
   const [first,second]=type.split('-')
   flat=impostor(viewInWorld(atlas,root),mixed?'detail':first,second,bridge)
   flat.plane.name='Turntable';flat.plane.receiveShadow=false
   scene.add(flat.plane);state=type
  }
  flat.plane.position.copy(pos);flat.plane.visible=true
  if(mixed){
   const refresh=sun.shadow.needsUpdate
   shadowPass(false);sun.shadow.needsUpdate=false
   const keep=root.children.filter(m=>!m.userData.asset&&m.visible)
   keep.forEach(m=>m.visible=false)
   try{bridge.capture(renderer,scene,eye,root,pos,px);capture++}
   finally{sun.shadow.needsUpdate=refresh;keep.forEach(m=>m.visible=true)}
  }
  root.visible=true;shadowPass(true)
  const w=mixed?t:type==='detail-depth'?1-smooth(57,87,px):type==='depth-card'?1-smooth(22,35,px):0
  direction=flat.update(eye,w,px).index
  return true
 }
 const info=()=>({...liveState,state:shadowOnly?state:'mesh',direction,bytes:flat?.bytes??0,patchSize:bridge?.target.width||0,progress,status,pending:!!job,bridgeCaptures:capture,atlas:atlas&&archiveInfo(atlas)})
 const install=data=>{
  const hash=JSON.stringify(keys())
  if(JSON.stringify(data.recipe)!==hash||Math.abs(data.side-side)>.002||data.origin.distanceTo(origin)>.002)throw Error('These views do not match the model or lighting.')
  invalidate()
  link(pool.keep(hash,data),hash,true);return info()
 }
 const save=async()=>{
  const a=await ensure(true)
  if(!a||!live)throw Error(status||'View generation canceled.')
  return archive(a)
 }
 return {info,box,update,ensure,save,install,invalidate,dispose(){live=false;invalidate()}}
}
