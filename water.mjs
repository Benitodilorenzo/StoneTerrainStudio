import {absorption} from './sorten.mjs'
import * as T from 'three/webgpu'
import {uniform,vec2,vec3,float,dot,texture,positionLocal} from 'three/tsl'

// Art-directed absorption and lifetime in accelerated studio seconds.
export const waterTypes={...absorption,
 granite:  {dark:.34,film:.78,seconds:12,dry:.57},
 gohrisch: {dark:.48,film:.50,seconds:24,dry:.74},
 limestone:{dark:.40,film:.60,seconds:18,dry:.68},
 sandstone:{dark:.51,film:.39,seconds:30,dry:.79}
}
let shared
function splatter(){
 if(shared)return shared
 const n=512,field=new Float32Array(n*n),data=new Uint8Array(4*n*n)
 let k=14931
 const r=()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)
 function oval(x,y,a,b,h){
  for(let j=Math.max(0,Math.floor(y-b));j<Math.min(n,y+b+1);j++)
   for(let i=Math.max(0,Math.floor(x-a));i<Math.min(n,x+a+1);i++){
    const q=((i-x)/a)**2+((j-y)/b)**2
    if(q<1)field[j*n+i]=Math.max(field[j*n+i],h*Math.sqrt(1-q))
   }
 }
 // The stain and the satellite drops live in the tangent plane of impact.
 for(let i=0;i<117;i++){
  const t=r()*6.2832,a=r()**1.8*70
  oval(256+Math.cos(t)*a,256+Math.sin(t)*a*.70,7+18*r(),6+19*r(),.36+.2*r())
 }
 for(let i=0;i<465;i++){
  const a=6.28*r(),rho=17+r()**1.3*215,s=.93+5.9*r()**4*(1-rho/320)
  const x=256+Math.cos(a)*rho,y=256+Math.sin(a)*rho*.74
  oval(x,y,s,s*(1+.5*r()),.81+.19*r())
  if(i%11===0)oval(x,y-s*1.6,s*.48,2.4*s,.68)
 }
 for(let i=0;i<n*n;i++){
  const norm=d=>Math.round(127+Math.max(-1,Math.min(1,d*3))*127)
  data[i*4]=norm((field[i-1]||0)-(field[i+1]||0))
  data[i*4+1]=norm((field[i-n]||0)-(field[i+n]||0))
  data[i*4+2]=Math.round(255*field[i]);data[i*4+3]=255
 }
 shared=new T.DataTexture(data,n,n)
 shared.magFilter=T.LinearFilter;shared.minFilter=T.LinearMipmapLinearFilter;shared.generateMipmaps=true;shared.needsUpdate=true
 return shared
}
export function waterEvents(){
 const zero=()=>uniform(new T.Vector3())
 const slots=Array.from({length:3},()=>({point:zero(),right:zero(),up:zero(),face:zero(),strength:uniform(0),start:-Infinity,life:1}))
 let ticket=0
 function hit(point,normal,rock,width=.67,now=performance.now()){
  const s=slots[ticket++%slots.length]
  s.start=now;s.life=waterTypes[rock].seconds*1000
  s.point.value.copy(point)
  const n=s.face.value.copy(normal).normalize()
  const ref=Math.abs(n.y)<.96?new T.Vector3(0,1,0):new T.Vector3(0,0,1)
  s.right.value.crossVectors(ref,n).normalize().applyAxisAngle(n,(ticket*2.39996)%1.3-.65)
  s.up.value.crossVectors(n,s.right.value).normalize().divideScalar(width)
  s.right.value.divideScalar(width)
  s.strength.value=1
 }
 function tick(now){
  let active=false
  for(const s of slots){
   const t=Math.max(0,Math.min(1,(now-s.start)/s.life))
   s.strength.value=1-t*t*(3-2*t)
   if(t<1)active=true
  }
  return active
 }
 function clear(){for(const s of slots){s.start=-Infinity;s.strength.value=0}}
 return {slots,hit,tick,clear}
}
export function droplets(events,N,point=positionLocal){
 let amount=float(0),slope=vec3(0)
 for(const s of events?.slots||[]){
  const p=point.sub(s.point)
  const coords=vec2(dot(p,s.right),dot(p,s.up)).add(.5)
  const v=texture(splatter(),coords)
  const front=dot(s.face,N).smoothstep(.05,.52).mul(float(1).sub(dot(p,s.face).abs().smoothstep(.04,.16)))
  const f=s.strength.mul(front)
  const level=v.b.smoothstep(.04,.36).mul(f)
  amount=amount.max(level)
  slope=slope.add(s.right.mul(v.r.sub(.498)).add(s.up.mul(v.g.sub(.498))).mul(level.mul(.31)))
 }
 return {amount,slope}
}

