import {clamp,rng,mix} from './reliefraum.mjs'
// Measured from the coping bed. The parapet and the walk follow a sloping
// line. At each turn both adjacent sections use the same mitred end face.
export function defences(plan,e,piece){
 const c=plan.spec,L=e.length,[ux,uz]=e.unit,half=c.thickness*.5
 const rand=rng(c.seed+e.index*1327+8291),r=(a,b)=>a+(b-a)*rand()
 const top=t=>mix(e.a[2],e.b[2],t/L)
 const point=(x,h,d)=>{
  const z=d*e.out,s=x+z*mix(e.left,-e.right,x/L)
  return [e.a[0]+s*ux-z*uz,h,e.a[1]+s*uz+z*ux]
 }
 // Do not let a narrow inside return invert a strip.
 const front=(e.left+e.right)*e.out
 const limit=d=>front*d>.83*L?L*.83/front:d
 const band=(a,b,base,cap,z0,z1,tone=1,rough=.79,follow=true)=>{
  const f=(t,h,d)=>point(t,h+(follow?top(t):0),limit(d))
  const slab=(lo,hi)=>[f(a,lo,z0),f(b,hi,z0),f(b,hi,z1),f(a,lo,z1)]
  if(b-a>.024&&Math.abs(limit(z0)-limit(z1))>.022)piece(slab(cap,cap+r(-.008,.008)),slab(base,base),tone,rough,true)
 }
 const fragments=(a,b,w,fn,offset=0)=>{
  const n=Math.max(1,Math.round((b-a)/w))
  let t=a
  for(let i=0;i<n;i++){
   const x=i===n-1?b:a+(i+1+r(-.11,.11)+offset)*(b-a)/n
   fn(t,x,i);t=x
  }
 }
 const available=Math.min(...e.holes.map(h=>top(h.mid+L*.5)-h.cap-(h.arch?h.r:0)-.26),Math.min(e.a[2],e.b[2])-.15)
 const drop=Math.min(.91,available-.25)
 const walk=c.walk&&drop>.57
 const depth=half+c.walkWidth
 if(walk){
  fragments(0,L,1.04,(a,b)=>band(a,b,-drop-.228,-drop,-depth+r(-.018,.018),-half+.084,1.17,.54))
  // A rear relieving arch supports a walk crossing a gateway. Its soffit
  // is outside the opening and the spandrels run to the underside of flags.
  for(const h of e.holes){
   if(!h.arch||h.round||h.r<.52||h.sill>.03)continue
   const x=L*.5+h.mid,inner=h.r+.028,rim=inner+.306
   const deck=t=>top(t)-drop-.219
   if(x-rim<.071||x+rim>L-.071||Math.min(deck(x-rim),deck(x+rim))<h.cap+inner+.122)continue
   if(e.holes.some(q=>q!==h&&Math.abs(q.mid-h.mid)<q.r+rim+.08))continue
   const d=-depth+.131
   const span=(quad,k,tone=1.12)=>{
    const face=z=>quad.map(([t,y])=>point(t,y,z))
    piece(face(d+k),face(-half+.015),tone,.64,true)
   }
   for(const s of [-1,1]){
    const a=x+s*inner,b=x+s*rim,steps=Math.max(2,Math.round(h.cap/.401))
    for(let i=0;i<steps;i++){
     const y=i*h.cap/steps-.005,t=(i+1)*h.cap/steps
     span([[a,y],[b,y],[b,t],[a,t]],r(-.033,.013),r(.98,1.31))
    }
   }
   const n=Math.max(9,2*Math.round(inner*6)+1)
   const arc=(i,gap)=>[x-Math.cos(i*Math.PI/n)*gap,h.cap+Math.sin(i*Math.PI/n)*gap]
   for(let i=0;i<n;i++){
    const a=arc(i,inner),b=arc(i+1,inner)
    const A=arc(i,rim),B=arc(i+1,rim)
    A[1]=Math.min(A[1],deck(A[0])-.05);B[1]=Math.min(B[1],deck(B[0])-.05)
    span([a,b,B,A],i===(n-1)/2?-.078:r(-.025,.004),r(1.09,1.47))
    if(B[0]-A[0]>.008)span([A,B,[B[0],deck(B[0])],[A[0],deck(A[0])]],.066,.96)
   }
  }
  // Rear corbels carry the flagstones. The wall is left intact above arches.
  const n=Math.max(1,Math.round(L/1.49))
  for(let j=0;j<n;j++){
   const t=L*(j+.5)/n,w=Math.min(.217,L*.21)
   const hole=e.holes.some(h=>Math.abs(t-h.mid-L*.5)<h.r+w+.22&&h.cap+(h.arch?h.r:0)+.33>top(t)-drop-.868)
   if(hole||top(t)-drop<.84)continue
   for(let m=0;m<3;m++){
    const z=-half-(.28+.291*m)*c.walkWidth,lo=-drop-.858+.212*m
    band(t-w,t+w,lo,lo+.222,z,-half+.083,1.05,.86)
   }
  }
 }
 const pitch=c.pitch,crown=c.merlon
 const n=Math.max(1,Math.round(L/pitch)),step=L/n
 const nodes=Array.from({length:n+1},(_,i)=>i*step)
 // An end merlon is shared across a turn. In the first course its boundary
 // aligns with the next wall, while the central stones break the joint.
 const cap0=-half-.044,cap1=half+.064
 for(let i=0;i<nodes.length;i++){
  const t=nodes[i],w=step*r(.269,.338)
  const a=Math.max(0,t-w),b=Math.min(L,t+w),h=crown*r(.984,1.018)
  const loss=c.wear>.68&&i&&i<n&&rand()<.22?Math.min(.37,h*.52):0
  const rows=Math.max(1,Math.round((h-loss)/clamp(c.block*.77,.26,.399)))
  for(let j=0;j<rows;j++){
   const lo=.073+(h-loss-.15)*j/rows-.005,hi=.073+(h-loss-.15)*(j+1)/rows
   const gap=r(.018,.051)
   fragments(a,b,j%2?.449:.733,(x,y)=>band(x,y,lo-.002,hi,-half+gap,half-gap,r(1,1.45),.77),j%2?.214:-.086)
  }
  fragments(a,b,1.31,(x,y)=>band(x,y,h-loss-.104,h-loss+.041,cap0,cap1,1.27,.693))
 }
 // A continuous coping, also under the raised blocks.
 fragments(0,L,.811,(a,b)=>band(a,b,-.083,.113,cap0,cap1,1.23,.668))
 if(available>.76)fragments(0,L,1.15,(a,b)=>band(a,b,-.575,-.405,half-.053,half+.095,1.11,.69))
 if(c.buttress&&Math.min(e.a[2],e.b[2])>2.65){
  const n=Math.max(1,Math.round(L/4.44)),bw=clamp(c.thickness*.58,.38,.73)
  for(let j=0;j<n;j++){
   const x=L*(j+.5)/n
   if(x<bw+.45||L-x<bw+.45||e.holes.some(h=>Math.abs(x-L*.5-h.mid)<h.r+bw+.48))continue
   const H=top(x)-.54,rows=Math.max(2,Math.round(H/.426))
   for(let i=0;i<rows;i++){
    const bottom=H*i/rows,cap=H*(i+1)/rows
    const a=1-i/rows,reach=half+.182+.54*a*a
    const w=bw*(.792+.167*a+.048*(i%2))
    const rect=(q,y,z)=>[point(x-q,y,half-.067),point(x+q,y,half-.067),point(x+q,y,z),point(x-q,y,z)]
    piece(rect(w-.01,cap,reach-.062),rect(w,bottom-.002,reach),r(.92,1.35),.907)
   }
   band(x-bw,x+bw,H-.03,H+.127,half-.054,half+.223,1.19,.729,false)
  }
 }
}
