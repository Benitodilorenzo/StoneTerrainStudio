import * as T from 'three/webgpu'
import {bedTransitions} from './mauerrelief.mjs'
import {MeshoptSimplifier as simplify} from 'three/addons/libs/meshopt_simplifier.module.js'

// Fixed vertex streams, one draw per material. Only replace indices after
// a local transition. Locked cluster borders also protect arch openings.
export async function sections(mesh,{size,limits,far=null,proxy=0,caps=null,error=.038,ratios=[1,.37,.115,.033],axis='xyz'}){
 await simplify.ready
 const main=mesh.geometry,positions=main.attributes.position.array
 const Source=main.index.array.constructor
 const clusters=new Map(),index=main.index.array,orig=main.index
 const K=new T.Vector3(),part=(i,k)=>positions[index[i]*3+k]
 const plans=main.userData.fixedSets
 let fit=main.userData.adjust
 const bed=!plans&&!!main.attributes.baseStone&&!!main.attributes.uv&&!!main.attributes.edgeType
 if(plans)for(const item of plans){
  const [x,y,z]=item.center
  const key=[x,axis.includes('y')?y:0,z].map(p=>Math.floor(p/size+.5)).join(':')
  let a=clusters.get(key)
  if(!a){a={key,box:new T.Box3(),slots:ratios.map(()=>[]),items:[],level:-1,d:0};clusters.set(key,a)}
  a.items.push(item.item)
  for(const id of item.levels[0])a.box.expandByPoint(K.fromArray(positions,id*3))
  a.slots.forEach((v,i)=>{for(const t of item.levels[i])v.push(t)})
 }
 delete main.userData.fixedSets
 if(!plans)for(let j=0;j<index.length;j+=3){
  const cell=k=>Math.floor((part(j,k)+part(j+1,k)+part(j+2,k))/(3*size)+.5)
  const key=cell(0)+':'+(axis.includes('y')?cell(1):0)+':'+(axis.includes('z')?cell(2):0)+(caps?.has(j)?':cap':'')
  let a=clusters.get(key)
  if(!a){a={key,box:new T.Box3(),ids:[],level:-1,d:0};clusters.set(key,a)}
  for(let k=j;k<j+3;k++){a.ids.push(index[k]);a.box.expandByPoint(K.fromArray(positions,index[k]*3))}
 }
 const groups=[...clusters.values()]
 let stored=0
 for(const a of groups){
  if(a.slots){
   a.indices=a.slots.map(v=>new Source(v))
   stored+=a.indices.reduce((s,v)=>s+v.byteLength,0);delete a.slots
   continue
  }
  const array=new Uint32Array(a.ids)
  let previous=array
  a.indices=ratios.map((ratio,n)=>{
   if(!n||array.length<42)return new Source(array)
   const target=Math.max(12,Math.floor(array.length*ratio/3)*3)
   const flags=['Sparse','LockBorder','Regularize']
   if(bed&&previous.length<=target)return new Source(previous)
   const [ids]=simplify.simplify(bed?previous:array,positions,3,target,error,flags)
   previous=ids
   return new Source(ids)
  })
  stored+=a.indices.reduce((s,v)=>s+v.byteLength,0);delete a.ids
 }
 if(bed)fit=bedTransitions(main,groups,orig)
 if(proxy){
  const [last]=simplify.simplify(new Uint32Array(index),positions,3,proxy*3,1,['Regularize'])
  far=new T.BufferGeometry()
  for(const [key,a] of Object.entries(main.attributes))far.setAttribute(key,a)
  far.setIndex(new T.BufferAttribute(new Source(last),1))
  stored+=far.index.array.byteLength
 }
 const attr=new T.BufferAttribute(new Source(index.length),1).setUsage(T.DynamicDrawUsage)
 main.setIndex(attr)
 const total=main.index.count/3
 let remote=false,visible=total,closest=Infinity
 const update=(eye,h,lock=-1)=>{
  const resolution=Math.max(.56,Math.min(2.4,h/875*.325/Math.tan(eye.fov*Math.PI/360)))
  let changed=false,shape=false,nearest=Infinity;closest=Infinity
  for(const a of groups){
   a.d=a.box.distanceToPoint(eye.position)
   closest=Math.min(closest,a.d)
   const d=a.d/resolution
   nearest=Math.min(nearest,d)
   let n=Math.max(a.level,0)
   while(n<limits.length-1&&d>limits[n]*(a.level<0?1:1.074))n++
   while(n>0&&d<limits[n-1]*.924)n--
   if(lock>=0)n=lock
   if(fit){
    let t=0
    if(lock<0){
     n=0
     while(n<limits.length-1&&d>=limits[n]*1.087)n++
     if(n<limits.length-1){
      const f=Math.min(1,Math.max(0,(d/limits[n]-.795)/.292))
      t=Math.round(f*f*(3-2*f)*160)/160
     }
    }
    if(n!==a.level||t!==a.phase){
     for(const i of a.items)fit.place(i,n,t)
     a.phase=t;shape=true
    }
   }
   if(a.level!==n){changed=true;a.level=n}
  }
  const proxyActive=lock===-1&&!!far&&nearest>limits.at(-1)*(remote?.9:1.05)
  if(proxyActive!==remote){changed=true;remote=proxyActive;mesh.geometry=remote?far:main}
  if(shape)fit.flush()
  if(!changed)return shape
  if(remote){visible=far.index.count/3;return true}
  let count=0
  for(const a of groups){const q=a.indices[a.level];attr.array.set(q,count);count+=q.length}
  // A full index buffer is retained. The renderer consumes the active prefix.
  main.setDrawRange(0,count);attr.clearUpdateRanges()
  attr.addUpdateRange(0,Math.min(attr.count,count+(count%2)));attr.needsUpdate=true
  visible=count/3;return true
 }
 const metrics=()=>{
  const counts=[0,0,0,0,0]
  for(const a of groups)counts[remote?4:a.level]++
  return {name:mesh.name,total,visible,counts,stored:stored+attr.array.byteLength+index.byteLength,closest,...(fit?{morphBytes:fit.bytes,...(bed?{moved:fit.affected,unmatched:fit.forgot}:{}),blending:groups.filter(a=>a.phase>0&&a.phase<1).length}:{})}
 }
 // OBJ must always represent the source, independently of the current camera.
 const full=()=>{if(fit)return fit.restore();const g=new T.BufferGeometry();for(const [k,v] of Object.entries(main.attributes))g.setAttribute(k,v);g.setIndex(orig);return g}
 const gc=()=>{if(far)(remote?main:far).dispose()}
 return {mesh,update,metrics,full,gc,distance:()=>closest,segments:()=>groups.map(a=>({key:a.key,distance:a.d,triangles:(remote?0:a.indices[a.level].length/3),level:remote?4:a.level,...(fit?{blend:a.phase}:{})}))}
}
export function attachLOD(info,sets,extras=[]){
 const active=sets.filter(Boolean)
 for(const a of active)a.mesh.userData.lod=a
 info.discard=()=>active.forEach(a=>a.gc())
 info.lods=active
 info.update=(camera,h,lock)=>{
  let change=false
  for(const a of active)if(a.update(camera,h,lock))change=true
  if(extras.length){
   const d=Math.min(...active.map(a=>a.distance()))
   for(const [m,end] of extras)if(m){
    const show=d<end*(m.visible?1.06:.92)
    if(m.visible!==show){m.visible=show;change=true}
   }
  }
  return change
 }
}
