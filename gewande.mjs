import * as T from 'three/webgpu'
import {dFdx,dFdy,vec3,texture,mix,float,normalLocal,positionLocal,transformNormalToView,attribute,uv as faceUV} from 'three/tsl'
import {rng,clamp} from './reliefraum.mjs'
import {geometry,scan} from './naturlicht.mjs'
import {sections} from './abschnitte.mjs'
import {defences} from './wehrgang.mjs'
import {plates,pigment} from './mauerfarben.mjs'
import {debris} from './schutt.mjs'
import {fractureField} from './abbruch.mjs'
import {fitJoints} from './versatz.mjs'

// A stone is one closed, irregular, chipped prism between two 3D quadrilaterals.
// The outside corner is shared over the return, not two rectangular stickers.
// Different streams keep the setting-out of the courses identical at every LOD.
const Tvec=a=>new T.Vector3(...a)
const V=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
const dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]))
const mean=q=>q.reduce((s,p)=>s.map((v,i)=>v+p[i]/q.length),[0,0,0])
const clampN=(v,a,b)=>Math.max(a,Math.min(v,b))
export function surrounds(plan,far=false){
 const {spec:c,edges}=plan,river=c.bond==='river',F=c.bond==='field'||river,S=c.bond==='slabs',R=c.bond==='courses',scar=c.wear
 const damage=fractureField(c)
 const random=rng(c.seed+743),chip=rng(c.seed+204),colour=rng(c.seed+292),p=[],uv=[],idx=[],col=[],fixedSets=[],tone=new T.Color()
 const r=(lo,hi)=>lo+(hi-lo)*random(),B=c.thickness*.5
 const jointPad=(j,e)=>Math.abs(j)>.17&&Math.abs(j)<2.06&&!e.point?(B+.042)*Math.abs(j):0
 const quarried={granite:0xe6edf7,gneiss:0xced4dc,basalt:0x8a9ba8,slate:0x97a8b8,gohrisch:0xeeb693,sandstone:0xf5c49d,limestone:0xfff6df,chalk:0xfffdf5,rhyolite:0xcc8672,tuff:0xcca57b}
 function piece(a,b,k=1,scuff=1,bonded=false,corner=-1,contact=null,loose=false,fall=null){
  // Canonical outward winding for both plan directions and the left jamb.
  const inside=Tvec(mean(b)).sub(Tvec(mean(a)))
  if(Tvec(a[1]).sub(Tvec(a[0])).cross(Tvec(a[2]).sub(Tvec(a[0]))).dot(inside)>0){a.reverse();b.reverse()}
  const first=idx.length,startPoint=p.length/3
  const center=mean([...a,...b]),tint=colour(),level=(.73+.54*colour())*k*(c.rock==='limestone'?1.66:1)
  tone.set(quarried[c.rock]||0xe3dbcf).multiplyScalar(level)
  tone.r*=.91+.24*tint;tone.b*=1.08-.27*tint
  const phase=[colour(),colour()]
  const push=(pt,v,ao=1)=>{
   p.push(...pt);uv.push(...phase)
   col.push(tone.r*ao,tone.g*ao,tone.b*ao,v)
   return p.length/3-1
  }
  const link=(i,j,n)=>{for(let v=0;v<n;v++){const u=(v+1)%n;idx.push(i+v,j+v,j+u,i+v,j+u,i+u)}}
  const min=Math.min(...a.map((v,i)=>dist(v,a[(i+1)%4])),dist(a[0],b[0]))
  const bevel=river?Math.min(.127,min*(bonded?.23:.361))*(.87+scar*.18)*Math.min(scuff,1.14):Math.min(.054,min*.18)*(.68+scar*.61)*scuff
  const facets=[]
  for(let i=0;i<4;i++){
   for(const j of far?[i]:[(i+3)%4,(i+1)%4]){
    const f=j===i?0:Math.min(.33,bevel*(.45+chip()**1.5*1.86)/(dist(a[i],a[j])||.01))
    facets.push([V(a[i],a[j],f),V(b[i],b[j],f*(.57+chip()*.72))])
   }
  }
  const n=facets.length,rings=[],faces=[]
  for(let side=0;side<2;side++){
   const C=mean(side?b:a),joint=p.length/3
   rings.push(joint)
   for(let i=0;i<n;i++){
    const q=facets[i],outer=q[side],inner=q[1-side]
    const fraction=Math.min(.22,bevel/(dist(outer,inner)||.01)*(.815+.27*chip())*(bonded?.54:.65))
    const pt=V(outer,inner,far?0:fraction)
    push(pt,far?.53:.51,far?.93:.861+chip()*.113)
   }
   let start=joint
   if(!far){
    start=p.length/3
    for(let i=0;i<n;i++){
     const q=facets[i],outer=q[side],offset=Math.min(.32,bevel*(.45+chip()*1.04)/Math.max(.05,dist(outer,C)))
     const pt=V(V(outer,C,offset),q[1-side],(.5-chip())*bevel*.51/Math.max(.14,dist(outer,q[1-side])))
     // The broken arris may wander along the bed. Its load-bearing
     // face must stay on the same plane even when the centre is removed.
     if(contact)pt[1]=contact(side,pt)
     push(pt,.76+chip()*.24,.89+chip()*.18)
    }
    const ringStart=idx.length
    link(start,joint,n)
    if(side)idx.push(...idx.splice(ringStart).reverse())
    faces.push(start)
    const mid=V(C,center,-Math.min(.18,(.12+chip()*.82)*bevel/Math.max(.01,dist(C,center))))
    if(contact)mid[1]=contact(side,mid)
    const middle=push(mid,.74,1.052)
    for(let i=0;i<n;i++){
     const j=(i+1)%n
     if(side)idx.push(start+j,start+i,middle);else idx.push(start+i,start+j,middle)
    }
   }else if(!side)idx.push(start,start+1,start+2,start,start+2,start+3)
   else idx.push(start,start+2,start+1,start,start+3,start+2)
  }
  link(rings[0],rings[1],n)
  if(!far){
   // Author all four index lists from this one block. Merging hulls by
   // area used to discard small keystones and leave notches at corners.
   const levels=[idx.slice(first)]
   function join(list,A,B){for(let i=0;i<A.length;i++){
    const j=(i+1)%A.length;list.push(A[i],B[i],B[j],A[i],B[j],A[j])
   }}
   function close(list,A){for(let i=1;i<A.length-1;i++)list.push(A[0],A[i],A[i+1])}
   // L1 removes only the centres and alternating vertices of the two
   // caps. Keep every arris along the visible sides so the quoins remain
   // seated when changing level.
   const circle=r=>Array.from({length:8},(_,i)=>r+i)
   const A=circle(rings[0]),B=circle(rings[1]),m1=[],m2=[]
   const cap=(L,P,start,reverse)=>{
    const C=[start,start+2,start+4,start+6],v=[]
    close(v,C)
    for(let i=0;i<4;i++){
     const j=(i+1)%4,t=i*2
     v.push(C[i],P[t],P[t+1],C[i],P[t+1],P[j*2],C[i],P[j*2],C[j])
    }
    if(reverse)v.reverse()
    L.push(...v)
   }
   cap(m1,A,faces[0],false);join(m1,A,B);cap(m1,B,faces[1],true)
   // L2 uses the same shoulder and face on both sides. A fan spanning
   // eight chipped vertices used to form concave triangles on thin sills.
   const mids=[a,b].map((face,side)=>{
    const C=mean(face),other=side?a:b,Q=[],R=[]
    for(let i=0;i<4;i++){
     const vertex=face[i],l=dist(vertex,other[i])
     const f=.5*(.89+scuff*.14)
     const depth=Math.min(.18,bevel*(bonded?.48:.644)/Math.max(.001,l))
     const radius=Math.min(.25,bevel*.974/Math.max(.001,dist(vertex,C)))
     const seat=V(V(vertex,other[i],depth),C,radius*.123)
     R.push(push(seat,.484,.897))
     Q.push(push(V(vertex,C,radius*f*2),.822,1.016))
    }
    return {Q,R}
   })
   const [f0,f1]=mids
   const inverse=[]
   close(m2,f0.Q);join(m2,f0.Q,f0.R);join(m2,f0.R,f1.R)
   close(inverse,f1.Q);join(inverse,f1.Q,f1.R);m2.push(...inverse.reverse())
   levels.push(m1,m2)
   // Move the last eight silhouette vertices just inside the chipped
   // outline. Preserve contact height on horizontal bearing stones.
   const coarse=(face,other)=>{
    const C=mean(face)
    return face.map((pt,i)=>{
     if(bonded)return push(pt,.698,.953)
     const out=V(pt,C,Math.min(.062,bevel*.207/Math.max(.05,dist(pt,C))))
     const seat=V(out,other[i],Math.min(.053,bevel*.12/Math.max(.05,dist(pt,other[i]))))
     return push(seat,.747,.975)
    })
   }
   const lo=[],p0=coarse(a,b),p1=coarse(b,a)
   const lid=[]
   close(lo,p0);join(lo,p0,p1);close(lid,p1);lo.push(...lid.reverse())
   levels.push(lo)
   fixedSets.push({center,levels,corner,...fall?{fall}:{}})
  }
  // Consume the same seeds as a sound piece. Bogus re-rolling of a whole
  // elevation on a local edit is especially noticeable in the corner stones.
  if(damage&&!loose){
   let hits=0
   for(const v of [...a,...b])if(damage.missing(...v,.038))hits++
   if(hits>=4||damage.missing(...center,Math.min(.33,B*.43))){
    p.length=startPoint*3;idx.length=first;uv.length=startPoint*2;col.length=startPoint*4
    if(!far)fixedSets.pop()
   }
  }
 }
 function clearance(e,towardEnd){
  return Math.min(e.length*.435,...e.holes.map(h=>e.length*.5+(towardEnd?-1:1)*h.mid-h.r-Math.min(.29,h.r*.68)))
 }
 for(const e of edges){
  const [u,v]=e.unit,L=e.length
  const world=(s,y,z)=>e.point?e.point(s,y,z):[e.a[0]+u*s-v*z,y,e.a[1]+v*s+u*z]
  const top=s=>e.top?e.top(s):e.a[2]+(e.b[2]-e.a[2])*s/L
  function stone(quad,extra=.08,tone=1,wear=1){
   const face=sign=>quad.map(([x,y])=>world(x,y,sign*(B+extra+r(-.008,.011))))
   piece(face(1),face(-1),tone,wear)
  }
  // Alternate headers and stretchers on a real mitred corner. The same
  // block crosses the seam and stops short of the nearest stone jamb.
  const prev=edges[e.index-1]||(c.kind==='house'?edges.at(-1):null)
  if(prev&&Math.abs(e.left)>(river?.48:.13)&&Math.abs(e.left)<2.06){
   const side=-Math.sign(e.left),along=[u,v],back=prev.unit.map(x=>-x)
   const gap=B*Math.abs(e.left)
   const arms=[gap+clearance(e,false),gap+clearance(prev,true)]
   const H=c.trim==='frame'?Math.min(.552,e.a[2]*.25):e.a[2],coarse=F?.94:S?.49:R?.64:.83
   const n=Math.max(2,Math.round(H/clampN(c.block*coarse,.17,.515)))
   const levels=Array.from({length:n+1},(_,j)=>(j+(j&&j<n?r(-.17,.17):0))*H/n)
   const maxSide=c.thickness*.86+.17
   // Neighbours share one pitched bed in world coordinates. Random
   // cuts, alternating headers and runners retain their own footprints.
   // Keep the bottom and the crown level. 0.08 mm on each buried face
   // prevents light leaks under float rounding in the far coordinates.
   const tilt=rng(c.seed+e.index*7937+2830)
   const beds=levels.map((y,i)=>{
    const x=i&&i<n?(tilt()-.5)*.032:0,z=i&&i<n?(tilt()-.5)*.032:0
    return p=>y+(p[0]-e.a[0])*x+(p[2]-e.a[1])*z
   })
   for(let i=0;i<n;i++){
    const h=levels[i+1]-levels[i],bevel=r(.048,.066)
    const z=(B+bevel)*side
    const origin=world(e.left*z,0,z)
    const q=(s,t,y)=>[origin[0]+along[0]*s+back[0]*t,y,origin[2]+along[1]*s+back[1]*t]
    const A=Math.min(arms[0],maxSide*r(.9,1.24)*(i%2?.66:1.29),Math.max(.37,h*3.23))
    const D=Math.min(arms[1],maxSide*r(.88,1.21)*(i%2?1.29:.64),Math.max(.41,h*3.15))
    const scatter=r(-.009,.009),sink=Math.min(.063,.008/Math.max(.17,Math.abs(e.left)))
    const bed=(side,p)=>side?beds[i](p)-(i?.00008:0):beds[i+1](p)+(i+1<n?.00008:0)
    const prism=(side,drift)=>[q(.006+drift*.29,-drift*.13,0),q(A+drift,sink+scatter*.31,0),q(A,D,0),q(sink-scatter*.27,D-drift,0)].map(p=>{p[1]=bed(side,p);return p})
    if(Math.min(A,D)>.12)piece(prism(0,r(-.027,.023)),prism(1,r(-.026,.03)),1.14,F?1.03:.86,true,e.index,bed)
   }
  }
  if(c.kind==='wall'&&river&&!e.point){
   for(const atEnd of [false,true]){
    if(e.index!==(atEnd?edges.length-1:0))continue
    const run=clearance(e,atEnd)-.029
    if(run<.08)continue
    const height=top(atEnd?L:0),count=Math.max(2,Math.round(height/(.88*c.block)))
    const levels=Array.from({length:count+1},(_,i)=>height/count*(i+(i&&i<count?r(-.158,.158):0)))
    const u=x=>atEnd?L-x:x
    for(let i=0;i<count;i++){
     const w=Math.min(run,c.block*r(.73,1.63)),z=B+r(.018,.056),x=r(-.086,-.041)
     const layer=(y,t)=>[world(u(x+t),y,z),world(u(w),y+r(-.013,.018),z-.01),world(u(w+r(-.018,.034)),y,-z),world(u(x),y,-z)]
     piece(layer(levels[i+1],-.006),layer(levels[i]-.006,.003),1.16,1.01)
    }
   }
  }
  if(c.trim==='stone')for(const h of e.holes){
   const x=L*.5+h.mid,y=h.cap
   const room=Math.min(x-h.r,L-x-h.r,...e.holes.filter(g=>g!==h).map(g=>(Math.abs(g.mid-h.mid)-g.r-h.r)*.488))
   const rim=Math.max(.044,Math.min(room-.006,R?.249:.312,h.r*r(.48,.71)))
   const gap=r(.002,.006),edge=h.r-.021
   const shoulder=R?.049:r(.05,.074)
   if(h.arch){
    const arc=h.round?2*Math.PI:Math.PI
    let n=clampN(Math.round(arc*(h.r+rim*.4)/clampN(c.block*.6,.156,.275)),7,32)
    if(!h.round)n|=1
    const angles=Array.from({length:n+1},(_,i)=>(i+(i&&i<n?r(-.133,.133):0))*arc/n)
    const Q=(a,rad)=>[x+rad*Math.cos(a),y+rad*Math.sin(a)]
    for(let i=0;i<n;i++){
     const key=i===(n-1)/2
     const radius=h.r+rim*(key?1.18:r(.88,1.04)),a=angles[i]+gap*.26/h.r,b=angles[i+1]-gap*.26/h.r
     stone([Q(a,edge),Q(a,radius),Q(b,radius+r(-.018,.021)),Q(b,edge)],shoulder+(key?.034:r(-.025,.017)),key?1.27:1.07,.83)
    }
   }else{
    const w=h.r+Math.min(room-.006,rim*1.28)
    const t=Math.max(.055,Math.min(.24,rim*1.06,Math.min(top(x-w),top(x+w))-y-.026))
    stone([[x-w,y-.01],[x+w,y-.01],[x+w-.035,y+t],[x-w+.015,y+t-.012]],shoulder+.019,1.14,.91)
   }
   if(!h.round){
    if(h.sill>.03){
     const w=h.r+Math.min(room-.004,rim*1.14),s=h.sill
     stone([[x-w,s-Math.min(.14,s)],[x+w-.017,s-Math.min(.165,s)],[x+w,s+.004],[x-w,s+.004]],shoulder+.069,1.24,.88)
    }
    for(const sign of [-1,1]){
     // Recessed bed closes the channel behind irregular inner arrises.
     const t=x+sign*(h.r-.011),u=x+sign*(h.r+Math.min(.051,rim*.43))
     const reveal=z=>[world(t,h.sill,z),world(u,h.sill,z),world(u,y,z),world(t,y,z)]
     piece(reveal(B+.012),reveal(-B-.012),.416,.31)
     const count=Math.max(1,Math.round((y-h.sill)/(S?.196:R?.343:.313)))
     const q=(y-h.sill)/count
     let y0=h.sill-.001,slope=0
     for(let i=0;i<count;i++){
      const y1=i+1===count?y-(h.arch?0:.006):h.sill+q*(i+1+r(-.18,.18))
      const z=x+sign*edge
      const w=Math.min(rim*(i%2?.88:1.25)*r(.93,1.13),room-.009)
      const end=x+sign*(h.r+w),tip=i+1===count?0:r(-.023,.024)
      stone([[z,y0],[end,y0+slope],[end+sign*r(-.031,.011),y1+tip],[z,y1]],shoulder+r(-.032,.012),1.04,.89)
      y0=y1-.0017;slope=tip
     }
    }
   }
  }
  // Wide keyed footings break the flat contact line. Raised thresholds
  // are intentionally excluded: a door remains a real, clear opening.
  // The river-stone plinth of a timber frame already carries the same
  // displaced cobbles across the facade. A second belt of projecting
  // rectangular shoes cuts across their joints at eye level.
  const cobblePlinth=c.kind==='house'&&c.trim==='frame'&&river
  if(!cobblePlinth&&(!e.point&&c.kind==='house'||c.coping)){
   const coin=rng(774+c.seed+e.index*13),a0=B*.91+.23
   let x=a0
   while(x<L-a0-.26){
    const W=Math.min(L-a0-x,(S?.407:.347)+coin()**1.1*(F?.67:.51))
    const z=x+W,H=(.16+.183*coin())*(S?.72:1)
    if(!e.holes.some(h=>h.sill<.38&&Math.abs((x+z-L)*.5-h.mid)<h.r+.29+W*.5)&&coin()>.18){
     const d=.074+coin()*.075
     const f=(t,y,v)=>world(t,y,e.out*(B+v))
     const low=[f(x,-.025,d),f(z,-.02,d*.76),f(z-.02,H*.83,d*.52),f(x+.027,H,d*.46)]
     const high=low.map(([a,b,h])=>[a+v*e.out*(d+.064),b,h-u*e.out*(d+.064)])
     piece(low,high,.884,1.63)
    }
    x=z+.005
   }
  }
  // Vary the coping as a continuous line. Shared joints, also at turns.
  if(c.crown==='battlements')defences(plan,e,piece)
  else if(c.coping||c.kind==='wall'&&c.style!=='house'||c.kind==='house'&&c.roof==='none'){
   const steep=c.coping,pipe=c.kind==='house'
   const start=jointPad(e.left,e),end=jointPad(e.right,e)
   if(start>0){
    const s=-Math.sign(e.left),z=s*(B+.042)
    const O=world(e.left*z,0,z),I=world(-e.left*z,0,-z)
    const A=world(start,0,z),D=[O[0]-prev.unit[0]*2*start,0,O[2]-prev.unit[1]*2*start]
    const course=[O,A,I,D],heights=[top(0),top(start),top(0),prev.top?prev.top(prev.length-start):prev.a[2]*start/prev.length+prev.b[2]*(1-start/prev.length)]
    const slice=y=>course.map(([x,_,z],i)=>[x,y+heights[i],z])
    piece(slice(steep?.229:pipe?.069:.113),slice(-.109),1,.86)
   }
   const span=L-start-end
   if(span<.032)continue
   const cobble=river&&!pipe&&!e.point
   const typical=cobble?clampN(c.block*(steep?.99:1.345),.246,.58):(steep?.227:S?.522:pipe?.61:.485)
   const count=Math.max(1,Math.round(span/typical))
   const joints=Array.from({length:count+1},(_,j)=>start+(j+(j&&j<count?r(-.221,.221):0))*span/count)
   if(cobble){
    // Mix long lying stones and short upright fillers. Match each end of
    // a bent section exactly so the cap on the corner stays in its seat.
    const run=Array.from({length:count},()=>.68+1.23*random()**1.87)
    const mult=span/run.reduce((a,b)=>a+b,0)
    for(let i=1;i<count;i++)joints[i]=joints[i-1]+run[i-1]*mult
   }
   if(e.profile){
    const limit=e.profile.length-1
    for(let i=1;i<limit;i++){
     if(Math.abs(e.profile[i-1]+e.profile[i+1]-2*e.profile[i])<.088)continue
     const x=e.knots[i]
     if(x<=start+.059||x>=L-end-.059)continue
     const k=joints.findIndex(t=>Math.abs(t-x)<.13)
     if(k===-1)joints.push(x)
     else if(k!==0&&k!==count)joints[k]=x
    }
    joints.sort((a,b)=>a-b)
   }
   const n=joints.length-1
   const lean=steep?r(.047,.11):.009
   const cw=steep?r(.055,.078):r(.025,.056)
   for(let i=0;i<n;i++){
    const a=joints[i],b=joints[i+1]
    const long=b-a>typical*1.1
    const h=cobble?(long?r(.105,.185):r(.127,.296))*(steep?1:.8):steep?r(.133,.29):pipe?r(.039,.108):river?r(.092,.235):r(.036,.202)
    const tilt=cobble?r(-.95,.95)*Math.min(.051,h*.47):0
    const width=cobble?r(-.034,.024):0
    const bottom=steep?.127:pipe?.106:river?.096:.152
    const ends=s=>[a,b].map((t,j)=>{
     const sign=j?1:-1,z=s*(B+cw+width+r(-.013,.018))
     const shift=!e.point?(i===0&&!j&&!start?e.left*z:i===n-1&&j&&!end?-e.right*z:0):0
     const delta=Math.min(.05,Math.abs(b-a)*.14)
     const dx=t+shift-sign*.001
     const pull=cobble?Math.min((b-a)*.152,r(.008,.045)):0
     const edge=cobble?r(.856,1.016):1
     const drift=cobble?Math.min(.047,lean)*.637:lean
     return [world(dx,top(t)-bottom,z),world(dx+(!j&&!i||j&&i===n-1?0:drift)+r(-.01,.01)-sign*pull,top(t)+h+sign*tilt+r(-delta*.55,delta*.55),edge*z+r(-.019,.02))]
    })
    const face=s=>{const [x,y]=ends(s);return [x[0],y[0],y[1],x[1]]}
    piece(face(1),face(-1),cobble?r(.94,1.24):river?1.19:.93,cobble?1.12:steep?1.19:.98)
   }
  }
 }
 if(plan.emit)plan.emit(piece)
 if(damage)debris(plan,(a,b,shade,fall)=>piece(a,b,shade,1.386,false,-1,null,true,fall))
 if(!p.length)return null
 const g=geometry({positions:new Float32Array(p),indices:new (p.length>196605?Uint32Array:Uint16Array)(idx),uv:new Float32Array(uv)})
 g.setAttribute('patina',new T.Float32BufferAttribute(col,4))
 if(fixedSets.length){
  g.userData.fixedSets=fixedSets
  // Three authored profiles have disjoint target positions. Normals are
  // generated on each actual target before packing the shared stream.
  const source=g.index,all=new (source.array.constructor)(idx.length+fixedSets.length*120)
  all.set(source.array)
  fixedSets.forEach((v,i)=>{all.set(v.levels[2],idx.length+i*120);all.set(v.levels[3],idx.length+i*120+84)})
  g.setIndex(new T.BufferAttribute(all,1))
  g.computeVertexNormals()
  g.setIndex(source)
  return fitJoints(g)
 }
 return g
}


export async function stoneTrim(plan,add){
 const g=surrounds(plan)
 if(!g)return
 const c=plan.spec
 const [A,N,paints,D]=await Promise.all([scan('rock_face_04'),scan('rock_face_04','nor_gl'),plates(),scan('rock_3')])
 const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
 // Vertices shared by a soffit and the jamb can have a nearly vertical
 // rest normal after thinning. Derivatives recover the actual face plane.
 // Use it for axis selection only. Anchors are always in physical metres.
 const sm=normalLocal.normalize(),grad=dFdx(positionLocal).cross(dFdy(positionLocal))
 const face=grad.mul(grad.dot(sm).sign()).normalize()
 const coords=attribute('blocks','vec4'),coarse=coords.w
 const normal=mix(sm,face,c.bond==='river'?.252:coarse.mul(.327).add(.673)).normalize()
 const q=mix(sm.abs(),face.abs(),coarse.mul(.11).add(.89)).pow(3.47).add(.00001),axis=q.div(q.x.add(q.y).add(q.z))
 const swatch=attribute('patina','vec4'),off=faceUV()
 const P=positionLocal.add(vec3(off.x.mul(4.291),off.y.mul(7.167),off.x.mul(3.519).add(off.y.mul(2.87)))).mul(off.x.mul(.47).add(.836))
 const sample=(map,scale)=>{
  const at=x=>typeof map==='number'?pigment(paints,map,x.mul(scale)):texture(map,x.mul(scale))
  return at(P.zy).mul(axis.x).add(at(P.xz).mul(axis.y)).add(at(P.xy).mul(axis.z))
 }
 const a=sample(A,.98),micro=sample(D,2.1),lick=sample(0,.577)
 const sx=texture(N,P.zy.mul(.87)).xy.sub(.5),sy=texture(N,P.xz.mul(.87)).xy.sub(.5),sz=texture(N,P.xy.mul(.87)).xy.sub(.5)
 const d=vec3(0,sx.y,sx.x).mul(axis.x).add(vec3(sy.x,0,sy.y).mul(axis.y)).add(vec3(sz,0).mul(axis.z))
 const foot=positionLocal.y.smoothstep(.04,.44).oneMinus()
 const wet=foot.mul(.38).add(.56).add(lick.b.mul(.49)).mul(c.wet)
 const line=normal.y.smoothstep(.04,.8)
 const growth=lick.g.mul(1.63).add(micro.r.mul(.39)).add(line.mul(.21)).add(foot.mul(.28)).add(c.moss*.617)
 const moss=growth.smoothstep(.68,.929).mul(Math.min(1,c.moss*5.2))
 const color=a.rgb.mul(vec3(1.46,1.89,2.38)).add(.023).mul(swatch.rgb).mul(micro.rgb.mul(2.23).add(.697))
 const freckle=lick.g.sub(lick.r.mul(.54)).mul(4).smoothstep(.31,.59).mul(c.wear*.65)
 const base=mix(color,lick.rgb.mul(vec3(.71,.73,.68)),freckle)
 const nap=sample(1,1.84).rgb
 const patina=mix(base,nap.mul(vec3(.67,.84,.48)),moss)
 const edge=coords.xyz.sub(.5).abs().mul(-1).add(.5)
 const inside=edge.x.min(edge.y).max(edge.x.max(edge.y).min(edge.z))
 // The last eight corners no longer have a bevel ring. Recover the
 // outward slope of each rim on that face. Keep the existing planar
 // projection and only bend its lighting towards the adjacent bed.
 const worn=inside.add(micro.r.sub(.172).mul(.069))
 const seam=worn.smoothstep(.011,.108)
 const grout=mix(float(1),seam.mul(.433).add(.567),coarse)
 const dx=dFdx(positionLocal),dy=dFdy(positionLocal)
 const r=dy.cross(face).mul(dFdx(inside)).add(face.cross(dx).mul(dFdy(inside)))
 const outward=r.mul(grad.dot(face).sign().negate()).div(r.length().max(1e-12))
 const shoulder=seam.oneMinus().mul(coarse).mul(.56)
 const bevel=normal.add(outward.mul(shoulder)).normalize()
 const fade=swatch.a.mul(.285).add(.823).mul(foot.mul(-.345).add(1)).mul(grout)
 mat.colorNode=patina.mul(fade).mul(wet.mul(-.44).add(1))
 mat.normalNode=transformNormalToView(bevel.add(d.mul(2.14)).normalize())
 mat.roughnessNode=float(.849).add(micro.g.mul(.32)).add(moss.mul(.116)).sub(wet.mul(.395)).clamp(.24,.99)
 mat.aoNode=fade.clamp(.38,1)
 const mesh=add(new T.Mesh(g,mat),'Stone trim',true)
 return await sections(mesh,{size:2.91,limits:[2.25,5.27,c.bond==='river'&&c.kind==='wall'?20.8:14.4,25],axis:'xz'})
}

export function pierPlan(c,base){
 const w=c.width,hip=c.style
 return {spec:{...c,kind:'wall',trim:'stone',style:hip,thickness:c.depth,coping:hip==='dry',
   bond:({house:'mixed',gate:'courses',ruin:'field',rubble:'field',dry:'slabs'})[hip]},
   edges:[{index:0,a:[-w/2,0,c.height],b:[w/2,0,c.height],length:w,unit:[1,0],out:1,left:0,right:0,
    holes:base.holes,point:(t,y,z)=>base.point(t-w/2,y,z),top:t=>base.raised(t-w/2)}]}
}

