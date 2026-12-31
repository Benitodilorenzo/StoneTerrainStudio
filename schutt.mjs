import {clamp,rng} from './reliefraum.mjs'
import {fractureField} from './abbruch.mjs'
// Statically batched with the surrounding masonry. Only the last impact
// is animated, never the older stones in a loaded or restored scene.
export function debris(plan,emit){
 const c=plan.spec,F=fractureField(c)
 if(!F)return
 const B=.5*c.thickness
 let pieces=0
 const chips=(x,y,z,w,h,d,yaw,roll,pitch,rand,tone,fall)=>{
  const co=Math.cos(yaw),si=Math.sin(yaw)
  const shape=sign=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([X,Z])=>{
   const dx=(X*(.69+.38*rand())+.085*sign)*w,dz=(Z*(.71+.36*rand())-.071*sign)*d
   return [x+co*dx-si*dz,y+h*(.68+.46*rand())*sign+roll*dx+pitch*dz,z+si*dx+co*dz]
  })
  const a=shape(1),b=shape(-1)
  emit(a,b,tone,fall)
 }
 // Broken beds have an aggregate surface and a chipped skin. Only put
 // slivers on exposed, supporting surfaces. They share the original joints.
 for(const e of plan.edges){
  const blade=F.wall(e)
  if(!blade)continue
  const rand=rng(c.seed+e.index*1987+376),ts=[0,...blade.knots,e.length]
  const [u,v]=e.unit,bearing=Math.atan2(v,u)
  for(let i=1;i<ts.length&&pieces<113;i++){
   const k=ts[i]-ts[i-1],s=ts[i-1]+k*(.35+.3*rand()),slots=blade.slots(.5*(ts[i-1]+ts[i]))
   if(!slots.length||k<.052||k>.54)continue
   const x=e.a[0]+s*u,z=e.a[1]+s*v,H=e.top?e.top(s):e.a[2]+s/e.length*(e.b[2]-e.a[2])
   for(const [lo,hi] of slots){
    if(lo<.07||lo>H-.023||hi-lo<.15)continue
    if(e.holes.some(q=>Math.abs(s-e.length*.5-q.mid)<q.r+.026&&lo>=q.sill-.051&&lo<=q.cap+(q.arch?q.r:0)+.051))continue
    const count=B>.19&&rand()<.77?2:1
    for(let n=0;n<count;n++){
     const off=B*(count===2?(n-.5)*.906:.32*(rand()-.5)),d=B*(count===2?.638:.983),h=Math.min(.126,k*(.28+rand()*.65))
     chips(x-v*off,lo+h*.064,z+u*off,k*(.52+.47*rand()),h,d,bearing+.55*(rand()-.5),rand()*.79-.44,.17*(rand()-.5),rand,.81+.32*rand())
     pieces++
    }
   }
  }
 }
 const hits=c.damage.filter(s=>s.kind==='push')
 if(!hits.length)return
 const taken=[]
 // The final heap is part of the asset, deterministic across camera
 // distance, serialization, undo and agent replay.
 for(const [id,p] of c.damage.entries()){
  if(p.kind!=='push')continue
  const [px,py,pz]=p.trail[0],rand=rng(c.seed+2171+id*1738)
  const chosen=plan.edges.map(e=>{
   const [u,v]=e.unit,t=clamp((px-e.a[0])*u+(pz-e.a[1])*v,0,e.length),dx=px-e.a[0]-t*u,dz=pz-e.a[1]-t*v
   return {e,t,side:Math.sign(u*dz-v*dx)||1,d:Math.hypot(dx,dz)}
  }).sort((a,b)=>a.d-b.d)[0]
  const {e,t,side}=chosen,[u,v]=e.unit
  const top=e.top?e.top(t):e.a[2]+(e.b[2]-e.a[2])*t/e.length
  const radius=p.radius*(.57+p.force*.79),height=Math.max(.31,top-py+radius*.9)
  const n=Math.min(Math.max(5,Math.round(230/hits.length)),Math.ceil((15+radius*14+height*4)*(c.trim==='frame'?.68:1.28)))
  const scale=clamp(c.block*.62,.134,.33)
  const newest=id===c.damage.length-1
  for(let j=0;j<n;j++){
   const w=scale*(.272+.835*(1-j/n)**1.79)*(.63+rand()*.78)
   const d=w*(.501+.44*rand()),h=w*(.42+.59*rand()),yaw=rand()*6.28
   const dx=(rand()+rand()-1)*(1.57*radius+height*.48+.86)
   const row=side*(rand()<.221?-1:1),spread=Math.min(3.4,.85+radius*.51+height*.197)
   const dz=row*(B*(.73+.8*rand())+.12+spread*rand()**2)
   const x=e.a[0]+(t+dx)*u-v*dz,z=e.a[1]+(t+dx)*v+u*dz
   let y=-.034
   for(const b of taken){
    if(Math.hypot(x-b.x,z-b.z)<(b.w+w)*.645)y=Math.max(y,b.y+b.h*.71)
   }
   if(y>.61)continue
   y+=h*.73
   if(c.damage.slice(id+1).some(l=>l.kind==='erase'&&l.trail.some(q=>Math.hypot(x-q[0],y-q[1],z-q[2])<l.radius+w*.28)))continue
   taken.push({x,y,z,w,h})
   const fall={
    from:[e.a[0]+u*(t+dx*.53)-v*B*row,Math.max(y+.179,Math.min(top,py-radius*.4+height*rand())),e.a[1]+v*(t+dx*.53)+u*B*row],
    delay:.135*rand(),axis:rand()*Math.PI*2,spin:(.5-rand())*6.7
   }
   chips(x,y,z,w,h,d,yaw,(rand()-.5)*.61,(rand()-.5)*.77,rand,.714+.536*rand(),newest?fall:undefined)
  }
 }
}
// Gravity, short bounce and rolling settle exactly into the encoded geometry.
export function motion(f,center,age){
 const [x,y,z]=center,g=9.81,drop=Math.max(.04,f.from[1]-y)
 const land=Math.sqrt(2*drop/g),tau=Math.max(0,age-f.delay),t=Math.min(1,tau/land)
 const after=Math.max(0,tau-land),rebound=.152*g*land
 const hop=Math.max(0,rebound*after-.5*g*after*after)
 const remaining=Math.max(0,1-t*.84-Math.min(.16,after*.886))
 const a=f.spin*remaining,s=Math.sin(a),c=Math.cos(a),u=Math.cos(f.axis),v=Math.sin(f.axis)
 return {dx:(f.from[0]-x)*remaining,dy:drop*(1-t*t)+hop,dz:(f.from[2]-z)*remaining,s,c,u,v,done:remaining<1e-6&&tau>=land&&hop<1e-5}
}
export function twist(arr,i,c,f,normal=false){
 const x=arr[i]-(normal?0:c[0]),y=arr[i+1]-(normal?0:c[1]),z=arr[i+2]-(normal?0:c[2])
 const t=(f.u*x+f.v*z)*(1-f.c)
 arr[i]=x*f.c-f.v*y*f.s+f.u*t+(normal?0:c[0]+f.dx)
 arr[i+1]=y*f.c+(f.v*x-f.u*z)*f.s+(normal?0:c[1]+f.dy)
 arr[i+2]=z*f.c+f.u*y*f.s+f.v*t+(normal?0:c[2]+f.dz)
}

// Short rafters only become visible where the covering is lost. No
// new mesh or material is needed on an intact building.
export function exposedTimbers(c,kit,a,b,d,f,seed){
 const field=fractureField(c)
 if(!field)return
 const rand=rng(seed+20881),hip=d.distanceTo(f)<.001,n=Math.max(2,Math.ceil(a.distanceTo(b)/.74))
 for(let i=0;i<n;i++){
  const u=(i+.52+rand()*.16)/n,low=a.clone().lerp(b,u),top=f.clone().lerp(d,u)
  const span=top.distanceTo(low),sections=Math.ceil(span/.119)
  if(span<.76)continue
  const point=(t,off)=>{const p=low.clone().lerp(top,t);p.y+=off;return p}
  const missing=t=>{
   const p=point(t,c.covering==='thatch'?.26:.032)
   return field.missing(p.x,p.y,p.z,.042)
  }
  const spans=[]
  let open=null
  for(let j=0;j<=sections;j++){
   const hole=j<sections&&missing((j+.5)/sections)
   if(hole&&open===null)open=j
   if(!hole&&open!==null){spans.push([open/sections,j/sections]);open=null}
  }
  const offset=c.covering==='thatch'?-.157:-.178
  for(const [x,y] of spans){
   const length=(y-x)*span
   if(length<.21)continue
   // Leave no unsupported spar if both wall plate and ridge are gone.
   for(const s of [-1,1]){
    if(s===1&&x<.02||s<0&&y>(hip?.886:.979))continue
    const base=s>0?x:y
    const left=Math.max(0,Math.min(.392,s>0?x:1-y))
    if(left*span<.195)continue
    const t=Math.min(length*(.21+rand()*.34),.75)
    const start=point(base-s*left,offset),end=point(base+s*t/span,offset-.033-.165*rand())
    kit.timber(start,end,.132,.148,null,0,true)
    const tail=end.clone().sub(start).normalize()
    const tip=end.clone().addScaledVector(tail,.054+rand()*.17)
    tip.y-=.03*rand()
    kit.timber(end.clone().addScaledVector(tail,-.058),tip,.048,.067,null,0,true)
   }
  }
 }
}
