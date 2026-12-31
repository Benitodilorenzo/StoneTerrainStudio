import * as T from 'three/webgpu'
import {motion,twist} from './schutt.mjs'

// Every block is authored once, with 34 detailed vertices, 16 intermediate
// targets and 8 approximate corners. Only 34 positions per block reach the
// GPU. Four incident profiles use the same material coordinates in metres.
const FULL=34,SOURCE=58
const slot=(i,j)=>i*17+j
export const target=Array.from({length:4},()=>new Uint8Array(FULL))
const localUVW=new Uint8Array(4*FULL)
for(let side=0;side<2;side++)for(let j=0;j<17;j++){
 const i=slot(side,j),k=j===16?0:Math.floor(j%8/2)
 target[0][i]=i
 target[1][i]=j<8?i:slot(side,8+2*k)
 target[2][i]=34+side*8+2*k+(j<8?0:1)
 target[3][i]=50+side*4+k
 localUVW[i*4]=(k===1||k===2)?255:0
 localUVW[i*4+1]=k>=2?255:0;localUVW[i*4+2]=side*255
}
// On bearing stones the two chipped rim vertices become a single bed
// corner. Using only the first chip creates a sawtooth along the joint.
// Reuse the pitched support corners of L2 without changing the arrises.
const bedTarget=target.slice()
bedTarget[1]=target[1].slice()
for(let i=0;i<FULL;i++)if(i%17>=8)bedTarget[1][i]=target[2][i]
// The representative vertex of each collapsed group is kept at every
// coarser step. All removed triangles have exactly zero area at handoff.
const canonical=new Uint8Array(SOURCE)
for(let i=0;i<FULL;i++)canonical[i]=i
for(let d=0;d<2;d++)for(let k=0;k<4;k++){
 canonical[34+d*8+2*k]=slot(d,k*2)
 canonical[35+d*8+2*k]=slot(d,8+k*2)
 canonical[50+d*4+k]=slot(d,8+k*2)
}
export function fitJoints(geom){
 const old=geom.attributes,plans=geom.userData.fixedSets,blocks=plans.length
 if(old.position.count!==blocks*SOURCE)throw Error('Unexpected corner geometry')
 const out=new T.BufferGeometry(),dynamic=T.DynamicDrawUsage
 const Ctor=FULL*blocks<=65535?Uint16Array:Uint32Array,full=new Ctor(blocks*192)
 const rgb=old.patina.array,points=old.position.array,normals=old.normal.array
 const xyz=new Float32Array(FULL*blocks*3),normal=new Float32Array(xyz.length),col=new Float32Array(FULL*blocks*4)
 const edges=new Uint8Array(col.length),uv=new Float32Array(FULL*blocks*2)
 const attr=(name,data,n,normalized=false)=>out.setAttribute(name,new T.BufferAttribute(data,n,normalized).setUsage(dynamic))
 attr('position',xyz,3);attr('normal',normal,3);attr('patina',col,4);attr('blocks',edges,4,true)
 out.setAttribute('uv',new T.BufferAttribute(uv,2))
 for(let i=0;i<blocks;i++){
  const plan=plans[i],start=i*FULL,src=i*SOURCE
  plan.item=i
  plan.levels=plan.levels.map(list=>list.map(x=>start+canonical[x-src]))
  full.set(plan.levels[0],192*i)
  uv.set(old.uv.array.subarray(src*2,(src+FULL)*2),start*2)
  edges.set(localUVW,start*4)
 }
 out.setIndex(new T.BufferAttribute(full,1))
 const live=['position','normal','blocks','patina'].map(k=>out.attributes[k])
 let first=blocks,last=-1
 const falling=plans.filter(p=>p.fall)
 let localTime=Infinity
 // Precomputed targets and a single update interval keep orbiting a
 // static house inexpensive. An unchanged distance band costs no uploads.
 function place(b,l,t){
  const ids=plans[b].corner>=0?bedTarget:target
  const ta=ids[l],tb=ids[Math.min(l+1,3)],s=1-t,inset=l===3?255:l===2?Math.round(t*255):0
  for(let i=0;i<FULL;i++){
   const k=b*FULL+i,a=b*SOURCE+ta[i],q=b*SOURCE+tb[i]
   const ix=k*3,ab=a*3,cd=q*3
   for(let j=0;j<3;j++){
    xyz[ix+j]=points[ab+j]*s+points[cd+j]*t
    normal[ix+j]=normals[ab+j]*s+normals[cd+j]*t
   }
   for(let j=0;j<4;j++)col[k*4+j]=rgb[a*4+j]*s+rgb[q*4+j]*t
   edges[k*4+3]=inset
  }
  const model=plans[b]
  if(model.fall){
   const f=model.fall
   f.l=l;f.t=t
   if(Number.isFinite(localTime)){
    const state=motion(f,model.center,localTime)
    f.done=state.done
    if(!state.done)for(let k=b*FULL*3;k<(b+1)*FULL*3;k+=3){
     twist(xyz,k,model.center,state)
     twist(normal,k,model.center,state,true)
    }
   }
  }
  first=Math.min(first,b);last=Math.max(last,b)
 }
 const flush=()=>{
  if(last<first)return
  for(const a of live){
   const stride=FULL*a.itemSize
   a.clearUpdateRanges()
   a.addUpdateRange(first*stride,(last-first+1)*stride)
   a.needsUpdate=true
  }
  first=blocks;last=-1
 }
 for(let i=0;i<blocks;i++)place(i,0,0)
 flush()
 out.computeBoundingBox();out.boundingBox.expandByScalar(.13)
 out.computeBoundingSphere();out.boundingSphere.radius+=.13
 const restore=()=>{
  const g=new T.BufferGeometry()
  for(const [name,source,n] of [['position',points,3],['normal',normals,3],['patina',rgb,4]]){
   const data=new Float32Array(n*FULL*blocks)
   for(let i=0;i<blocks;i++)data.set(source.subarray(i*SOURCE*n,(i*SOURCE+FULL)*n),i*FULL*n)
   g.setAttribute(name,new T.BufferAttribute(data,n))
  }
  const mask=edges.slice()
  for(let i=3;i<mask.length;i+=4)mask[i]=0
  g.setAttribute('blocks',new T.BufferAttribute(mask,4,true))
  g.setAttribute('uv',out.attributes.uv);g.setIndex(new T.BufferAttribute(full,1))
  return g
 }
 if(falling.length)out.userData.fall=time=>{
  localTime=time
  let moving=false
  for(const p of falling){
   place(p.item,p.fall.l,p.fall.t)
   moving||=!p.fall.done
  }
  flush()
  if(!moving)localTime=Infinity
  return moving
 }
 out.userData.fixedSets=plans
 out.userData.adjust={place,flush,restore,blocks,perBlock:FULL,bytes:points.byteLength+normals.byteLength+rgb.byteLength}
 geom.dispose()
 return out
}
