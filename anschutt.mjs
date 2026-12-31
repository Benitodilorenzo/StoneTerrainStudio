// World coordinates XZ in metres. A contact is a solid ribbon, or the boundary
// of a closed volume. The same sampler accepts tapering, open root traces.
import {clamp,smooth,mix} from './reliefraum.mjs'
import {fractureField} from './abbruch.mjs'
import {footprint,world} from './hofplan.mjs'
export function support({id,path,closed=false,radius,height,openings=[]}){
 const edges=[]
 let area=0
 for(let i=0;i<path.length-(closed?0:1);i++){
  const [x,z]=path[i],j=(i+1)%path.length,[a,b]=path[j],length=Math.hypot(a-x,b-z)
  if(length<.00001)continue
  area+=x*b-a*z
  const dx=(a-x)/length,dz=(b-z)/length
  const cuts=openings.filter(o=>o.edge===i)
  const pair=v=>Array.isArray(v)?[v[i],v[j]]:[v,v]
  edges.push({x,z,dx,dz,length,cuts,r:pair(radius),h:pair(height),index:i})
 }
 const sign=area>0?-1:1
 function nearest(X,Z){
  let sq=Infinity,inside=false,result
  for(const a of edges){
   const {x,z,dx,dz,length}=a
   const u=X-x,v=Z-z
   if(closed&&(v<0)!==(v<dz*length)&&u<dx*v/dz)inside=!inside
   const s=clamp(dx*u+dz*v,0,length),rx=u-s*dx,rz=v-s*dz,d=rx*rx+rz*rz
   if(d>=sq)continue
   sq=d
   const t=s/length,r=mix(...a.r,t)
   let h=mix(...a.h,t)
   for(const g of a.cuts){
    const sill=Math.max(0,(g.sill||0)-.12)
    h=Math.min(h,mix(sill,h,smooth(.075,.52,Math.abs(s-g.at)-g.width*.5)))
   }
   result={x:x+s*dx,z:z+s*dz,across:v*dx-u*dz,over:Math.abs(u*dx+v*dz-s),nx:-dz,nz:dx,
    edge:a.index,r,height:h}
  }
  if(!result)return null
  return {...result,dist:Math.sqrt(sq),outside:closed?sign:Math.sign(result.across)||1,inside}
 }
 return {id,closed,edges,nearest}
}
export function bankShape(o){
 const a=o.plan,well=a.kind==='well'||!!a.recipe
 const openings=[...a.openings||[]],damage=fractureField(a)
 if(damage){
  // Use the very same local breach for deposited soil and walking clearance.
  for(let i=0;i<a.points.length-(a.kind==='house'?0:1);i++){
   const p=a.points[i],q=a.points[(i+1)%a.points.length],L=Math.hypot(q[0]-p[0],q[1]-p[1])
   const v=damage.wall({a:p,length:L,unit:[(q[0]-p[0])/L,(q[1]-p[1])/L],index:i})
   if(!v)continue
   const ts=[0,...v.knots,L]
   let active
   for(let j=1;j<ts.length;j++){
    const slot=v.slots(.5*(ts[j-1]+ts[j])).find(h=>h[0]<.142)
    if(!slot){active=null;continue}
    const height=slot[1]
    if(!active||(height>1.68)!==(active.height>1.68)){
     active={edge:i,at:ts[j-1],sill:0,width:0,height}
     openings.push(active)
    }
    const start=active.at-active.width*.5
    active.width=ts[j]-start;active.at=(start+ts[j])*.5
    active.height=Math.min(active.height,height)
   }
  }
 }
 return support({id:o.id,path:footprint(a).map(p=>world(o,p)),closed:a.kind!=='wall',
  radius:well?.175:a.thickness*.5,height:well?a.height:a.points.map(p=>p[2]??a.height),openings})
}
// In an overhead view the painted side decides. In perspective clicking
// through the wall snaps to its camera-facing foot, even near a parapet.
export function bankTarget(items,point,r,eye,hit,locked){
 let best=null,nearest=Infinity
 for(const o of items){
  if(locked&&o.id!==locked.id||!locked&&hit&&o.id!==hit.id)continue
  const obj=bankShape(o),at=hit?.id===o.id?[hit.point[0],hit.point[2]]:point
  const q=at&&obj.nearest(...at)
  if(!q||q.over>Math.max(.26,.65*r))continue
  const d=q.dist-q.r
  if(d>Math.min(nearest,Math.max(.31,r*(locked?.96:.63))))continue
  if(!hit&&obj.closed&&q.inside&&d>.07)continue
  const front=eye?(eye.x-q.x)*q.nx+(eye.z-q.z)*q.nz:q.across
  const side=locked?.side??(obj.closed?q.outside:Math.sign(front)||q.outside)
  if(eye&&!hit&&!locked&&q.across*side<-.05)continue
  const offset=q.r+Math.max(.015,hit?0:Math.min(d,r*.44))
  const place=[q.x+q.nx*offset*side,q.z+q.nz*offset*side]
  best={id:o.id,side,place,q};nearest=d
 }
 return best
}
// Banks are evaluated on top of the levelled pad. They never enter the
// foundation-height calculation. Cache touched grid cells until the layout changes.
export function bankLayer(){
 const strokes=[]
 let cache=null
 function clear(){strokes.length=0;cache=null}
 function add(s){strokes.push(s)}
 function lay(items,ids,p,f,h,heights){
  if(!strokes.length)return
  if(cache?.items!==items)cache={items,done:0,shapes:new Map(),layers:new Map()}
  const {shapes,layers}=cache
  for(;cache.done<strokes.length;cache.done++){
   const {bank,mode,points,radius:r,power}=strokes[cache.done]
   let shape=shapes.get(bank.id),map=layers.get(bank.id)
   if(!shape){
    const o=items.find(a=>a.id===bank.id)
    if(!o)continue
    shapes.set(bank.id,shape=bankShape(o));layers.set(bank.id,map=new Map())
   }
   const side=bank.side,R=Math.max(r,h*1.72)
   for(const [x,z] of points){
    const base=shape.nearest(x,z)
    if(!base||base.dist>R+base.r||base.over>R*.92)continue
    const width=R+base.r
    ids(x-width,x+width,z-width,z+width,(k,X,Z)=>{
     const q=shape.nearest(X,Z)
     if(!q||q.inside||q.height<.001||q.across*side<-.001)return
     const away=Math.max(0,q.dist-q.r),along=Math.hypot(base.x-q.x,base.z-q.z)
     const t=Math.hypot(along/R,away/(R+.12),q.over/R)
     if(t>=1)return
     // The cut-off falls inside the stone. No height gain at an opening,
     // no dirt underneath the opposite face, no peak higher than the wall.
     const edge=smooth(.008,Math.max(.02,q.r-.09),q.across*side)
     const limit=Math.min(Math.max(0,q.height*.925-.075),.80*R)*(1-smooth(.015,1,t))*edge
     if(limit<=0)return
     const old=map.get(k)||0
     const force=Math.min(.168,R*.184)*power*(1-smooth(0,1,t))*edge
     const change=mode==='lower'?-force:force*Math.max(0,1-old/limit)
     if(change)map.set(k,Math.max(0,old+change))
    })
   }
  }
  for(const [id,map] of layers){
   const height=heights.get(id)
   if(height==null)continue
   for(const [i,t] of map){
    if(t<.00001)continue
    const k=3*i,gain=Math.min(t,Math.max(0,height+.03+t-p[k+1]))
    p[k+1]+=gain
    f[k]=mix(f[k],.38,clamp(gain*4))
    f[k+1]*=1-.81*clamp(gain*5)
    f[k+2]=clamp(f[k+2]+Math.min(.11,gain*.21))
   }
  }
 }
 return {clear,add,lay}
}
