import {rng,noise} from './reliefraum.mjs'
import * as T from 'three/webgpu'
const up=new T.Vector3(0,1,0)
// A continuous dark roof deck and staggered courses of hand split shingles.
// All four corners belong to the same ruled surface, including on triangular hips.
export function courses(c,kit,seed,a,b,d,f,far=false){
 const r=rng(seed+811),N=noise(seed+391),age=c.roofAge
 const span=a.distanceTo(b),hip=d.distanceTo(f)<.0001
 const climb=a.clone().lerp(b,.5).distanceTo(d.clone().lerp(f,.5))
 if(span<.001||climb<.001)return
 const V=(u,t,y)=>{
  const p=a.clone().lerp(b,u).lerp(f.clone().lerp(d,u),t)
  const sag=-.117*age*4*u*(1-u)*Math.sin(t*Math.PI)
  return p.addScaledVector(up,y+sag)
 }
 const count=Math.max(2,Math.ceil(climb/(.333+.096*r())))
 const width=.164+.069*r()
 // Avoid cracks between the decking and its eaves. Where a gable sags,
 // the matching underside is supported on two more battens.
 const columns=Math.max(2,Math.ceil(span/2.1))
 for(let i=0;i<columns;i++)for(let j=0;j<count;j++){
  const u=i/columns,v=(i+1)/columns,t=j/count,s=(j+1)/count
  kit.board(V(u,t,.008),V(v,t,.008),V(v,s,.008),V(u,s,.008),span/columns,climb/count,true)
 }
 if(far)return
 let begin=0
 const lengths=Array.from({length:count},()=>.89+r()*.22)
 const sum=lengths.reduce((x,y)=>x+y)
 for(let row=0;row<count;row++){
  const end=row===count-1?1:begin+lengths[row]/sum
  const W=span*(hip?1-begin:1)
  if(W<.04)break
  const panels=Math.max(1,Math.ceil(W/(width*(.928+r()*.153))))
  const weights=Array.from({length:panels},(_,i)=>(i===0&&row%2?.51:1)*(.67+r()*.66))
  const total=weights.reduce((x,y)=>x+y)
  let x=0
  for(let i=0;i<panels;i++){
   const next=i===panels-1?1:x+weights[i]/total
   const gap=.0015+r()*.0031
   const left=x+(i?gap/W:0),right=next-(i===panels-1?0:gap/W)
   const shift=(.006+.066*age)*N(9*x+2.6,.41*row)
   const overlap=(row?.084:.135)+(.028+.086*age)*r()**1.49+shift-age*.047*(r()<.107?1:0)
   const h=.067+(.008+.031*age)*r()+.018*age*N(x*6.59,row*.38)
   const extension=(r()-.5)*(.012+.077*age)
   const A=V(left,begin-overlap/climb,h),B=V(right,begin-(overlap+extension)/climb,h+.016*(r()-.5))
   const D=V(right,end,.039),F=V(left,end,.039)
   kit.shake(A,B,D,F,.016+.013*r(),r()<.052+.69*age,.982+age*(-.064+.281*N(4*x,row*.5)))
   x=next
  }
  begin=end
 }
 // Support detail only along the visible drip line, not a row of floating ends.
 const seats=Math.max(1,Math.floor(span/.76))
 for(let i=0;i<seats;i++){
  const x=(i+.52)/seats,u=V(x,-.013,-.106),v=V(x,Math.min(.37,.78/climb),-.137)
  kit.timber(u,v,.111,.157)
 }
}
export function ridge(c,kit,a,b,across){
 const L=a.distanceTo(b),along=b.clone().sub(a).normalize(),r=rng(c.seed+288)
 if(L<.01)return
 const start=a.clone().addScaledVector(along,-.092),end=b.clone().addScaledVector(along,.092)
 kit.timber(start,end,.198,.172)
 const count=Math.max(1,Math.ceil(L/.879)),V=(s,k,h)=>a.clone().lerp(b,s).addScaledVector(across,k).addScaledVector(up,h)
 for(let j=0;j<count;j++){
  const x=(j-.08)/count,y=(j+1+.074*r())/count
  const h=.176+.021*r(),run=.207+r()*.031
  for(const q of [-1,1]){
   const depth=.031+.011*r()
   kit.shake(V(x,q*run,.022),V(y,q*run,.019),V(y,-q*.011,h),V(x,-q*.011,h),depth,false,.93)
  }
 }
}
