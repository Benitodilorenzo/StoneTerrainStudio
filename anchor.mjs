import * as T from 'three/webgpu'
import {vec2,vec3,vec4,dot,mix,texture,Fn,Loop,positionLocal,positionViewDirection,cameraProjectionMatrixInverse,screenUV,cameraPosition,cameraWorldMatrix,modelWorldMatrixInverse} from 'three/tsl'
import {topology} from './geolo/fragment.js'

// Fixed object-space relief table. One shared chart address serves every
// visible mesh, all shadow-independent material channels and every atlas view.
// No UVs, shading normals, wetness or moss masks are interpolated between LODs.
export function bakeField(g){
 const src=g.reference,n=g.n,t=n+1
 const {frame,positions,base,field,axis,bio,normals}=src
 const {origin,positive,negative}=frame
 const data=new Uint16Array(6*t*t*4*4)
 const write=(slot,id,x,y,z,w)=>{
  let k=(slot*6*t*t+id)*4
  for(const a of [x,y,z,w])data[k++]=T.DataUtils.toHalfFloat(a)
 }
 let error=0
 topology(n).rays.forEach((v,i)=>{
  const j=3*i,h=4*i
  const p=v.map((_,d)=>positions[j+d]-origin[d])
  const vec=p.map((q,d)=>q/(q>0?positive[d]:negative[d]))
  const r=Math.max(...vec.map(Math.abs))
  for(let d=0;d<3;d++){
   error=Math.max(error,Math.abs(vec[d]/r-v[d]))
   if(Math.abs(v[d])!==1)continue
   const face=2*d+(v[d]>0?1:0)
   const grid=d=>Math.round((v[d]+1)*n*.5)
   const id=face*t+grid((d+1)%3)+6*t*grid((d+2)%3)
   write(0,id,normals[j],normals[j+1],normals[j+2],r)
   write(1,id,base[j],base[j+1],base[j+2],field[j+1])
   write(2,id,axis[j],axis[j+1],field[j],field[j+2])
   write(3,id,bio[h]/255,bio[h+1]/255,bio[h+2]/255,bio[h+3]/255)
  }
 })
 if(error>.00002)throw new Error('Discontinuous material coordinates '+error)
 const map=new T.DataTexture(data,6*t,4*t,T.RGBAFormat,T.HalfFloatType)
 map.magFilter=map.minFilter=T.LinearFilter;map.generateMipmaps=false
 map.needsUpdate=true
 delete g.reference
 return {map,frame,n,bytes:data.byteLength}
}

export function anchor(field,cfg,perspective=false){
 const {map,n,frame}=field
 const origin=vec3(...frame.origin)
 const above=vec3(...frame.positive.map(k=>1/k)),below=vec3(...frame.negative.map(k=>1/k))
 const locate=p=>{
  const v=p.sub(origin)
  const q=v.mul(v.greaterThanEqual(vec3(0)).select(above,below))
  const a=q.abs()
  const r=a.x.max(a.y).max(a.z).max(.001)
  const u=q.div(r)
  const m=a.x.greaterThanEqual(a.y.max(a.z)).select(vec3(u.yz,q.x.greaterThan(0).select(1,0)),
    a.y.greaterThanEqual(a.z).select(vec3(u.zx,q.y.greaterThan(0).select(3,2)),vec3(u.xy,q.z.greaterThan(0).select(5,4))))
  return vec3(m.xy.mul(.5).add(.5).mul(n).add(.5).div(n+1).add(vec2(m.z,0)).div(vec2(6,4)),r)
 }
 const lookup=(where,k)=>texture(map,where.xy.add(vec2(0,k*.25))).level(0)
 // The same camera ray always enters the same reference box, even while
 // vertices move beneath it. Follow it to the static radial height field.
 const hit=Fn(()=>{
  // Perspective pass starts at the optical centre and unprojects the pixel.
  // No interpolated position, normal, or UV from the live triangles enters it.
  // The orthographic atlas is always drawn from the single unmodified mesh.
  const source=perspective?modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz:positionLocal
  const projected=cameraProjectionMatrixInverse.mul(vec4(screenUV.mul(vec2(2,-2)).add(vec2(-1,1)),.5,1))
  const backward=perspective?projected.xyz.negate():positionViewDirection
  const direction=modelWorldMatrixInverse.mul(cameraWorldMatrix.mul(vec4(backward,0))).xyz.normalize().toVar()
  const box=vec3(cfg.width,cfg.height,cfg.depth).mul(.5)
  const v=source.sub(vec3(0,cfg.height*.5,0))
  const span=box.sub(v.mul(direction.sign())).div(direction.abs().max(.000001))
  const start=span.x.min(span.y).min(span.z)
  const p=source.add(direction.mul(start)).toVar()
  const cap=.23*Math.max(cfg.width,cfg.height,cfg.depth)
  Loop(7,()=>{
   const address=locate(p).toVar()
   const sample=lookup(address,0).toVar()
   const normal=sample.xyz.normalize()
   const delta=p.sub(origin).mul(sample.w.div(address.z).sub(1))
   const step=dot(delta,normal).div(dot(direction,normal).max(.36)).clamp(-cap,cap)
   p.addAssign(direction.mul(step))
  })
  return p
 })()
 const addr=locate(hit),face=lookup(addr,0),stone=lookup(addr,1),ecology=lookup(addr,2)
 const axis=vec3(ecology.xy,ecology.x.add(ecology.y).oneMinus().max(0))
 return {p:hit,N:face.xyz.normalize(),base:stone.xyz,weights:axis,climate:vec3(ecology.z,stone.w,ecology.w),bio:lookup(addr,3)}
}
