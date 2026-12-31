import {bankLayer} from './anschutt.mjs'
import {terrain,soils} from './boden.mjs'
import {footprint,world,extent} from './hofplan.mjs'
import {clamp,smooth,mix} from './reliefraum.mjs'
const sq=x=>x*x
export function distanceTo(points,x,z,closed){
 let min=Infinity,inside=false
 for(let i=0;i<points.length-(closed?0:1);i++){
  const [a,b]=points[i],[c,d]=points[(i+1)%points.length],u=c-a,v=d-b
  const t=clamp(((x-a)*u+(z-b)*v)/Math.max(1e-10,u*u+v*v))
  min=Math.min(min,sq(x-a-u*t)+sq(z-b-v*t))
  if(closed&&(b>z)!==(d>z)&&x<a+u*(z-b)/v)inside=!inside
 }
 return Math.sqrt(min)*(inside?-1:1)
}
// Preserve the untouched soil. Levelling pads are evaluated after brush edits,
// so moving or removing a house always uncovers the original terrain.
export function earthwork(land,read=()=>.5,n=176){
 const config={...land,mode:'ground',width:land.size,depth:land.size}
 const bed=terrain(config,read,n),p=bed.positions,f=bed.fields,L=p.length/3,h=land.size/n
 const baseY=Float32Array.from({length:L},(_,i)=>p[3*i+1]),baseF=f.slice(),edits=baseY.slice(),soil=baseF.slice()
 const deposits=bankLayer()
 const pad=new Float32Array(L),weight=new Float32Array(L),damp=new Float32Array(L)
 const ids=(x0,x1,z0,z1,func)=>{
  const left=Math.max(0,Math.floor(x0/h+n*.5)),right=Math.min(n,Math.ceil(x1/h+n*.5)),top=Math.max(0,Math.floor(z0/h+n*.5)),bottom=Math.min(n,Math.ceil(z1/h+n*.5))
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
   const k=j*(n+1)+i
   func(k,p[3*k],p[3*k+2],i,j)
  }
 }
 const reset=()=>{
  deposits.clear();edits.set(baseY);soil.set(baseF);expose()
 }
 function expose(){
  f.set(soil)
  for(let i=0;i<L;i++)p[3*i+1]=edits[i]
 }
 function apply(mark,anchorY){
  const {mode,radius:r,power:power}=mark,W=n+1
  const fix=mark.points[0]
  const at=(x,z)=>Math.round(clamp(x/h+n*.5,0,n))+W*Math.round(clamp(z/h+n*.5,0,n))
  const level=anchorY??edits[at(fix[0],fix[1])]
  if(mark.bank){deposits.add(mark);return level}
  const smoothHeights=[]
  const sculpt=mode==='raise'||mode==='lower',dir=mode==='raise'?1:-1
  const R=sculpt?Math.max(h*1.95,r):r
  const span=Math.max(1,Math.round(.59*R/h))
  // Calculate the crest against this stamp's input. Opposite slopes remain
  // responsive. The local slope budget also limits sub-cell brushes.
  function push(k,i,j,d){
   const H=edits[k]
   const left=edits[k-Math.min(i,span)],right=edits[k+Math.min(n-i,span)]
   const front=edits[k-Math.min(j,span)*W],back=edits[k+Math.min(n-j,span)*W]
   const excess=Math.max(0,dir*(H-(left+right+front+back)*.25))/(h*span)
   const peak=Math.max(0,dir*(H-baseY[k]))/R
   const near=Math.max(0,dir*(H-edits[i?k-1:k]),dir*(H-edits[i<n?k+1:k]),
    dir*(H-edits[j?k-W:k]),dir*(H-edits[j<n?k+W:k]))/h
   const guard=1/(1+4.9*excess*excess+1.23*peak*peak+1.7*near*near)
   const amount=Math.min(.181,.12*R)*power*(1-smooth(.085,1,d))*guard
   smoothHeights.push(k,clamp(H+dir*Math.min(amount,h*Math.max(0,1.08-near)),-8,8))
  }
  for(const [x,z,yaw=0,side=1] of mark.points){
   if(mode==='foot')continue
   ids(x-R,x+R,z-R,z+R,(k,X,Z,i,j)=>{
    const d=Math.hypot(X-x,Z-z)/R
    if(d>=1)return
    const t=1-smooth(.015,1,d),a=t*power,w=clamp(a)
    const s=3*k
    if(sculpt)push(k,i,j,d)
    if(mode==='level')edits[k]=mix(edits[k],level,w)
    if(mode==='smooth'){
     const l=Math.min(2,i,n-i),b=Math.min(2,j,n-j)*W
     const m=(edits[k-l]+edits[k+l]+edits[k-b]+edits[k+b])*.25
     smoothHeights.push(k,mix(edits[k],m,w))
    }
    if(mode==='press'||mode==='lift')edits[k]+=(mode==='lift'?1:-1)*soils[land.style][3]*land.press*a
    if(mode==='wet'||mode==='dry'||mode==='mud')soil[s+2]=clamp(soil[s+2]+(mode==='dry'?-1:1)*.75*a)
    if(mode==='path'||mode==='mud'||mode==='press'){
     soil[s+1]=Math.max(soil[s+1],clamp(w*1.41))
     soil[s]=Math.min(soil[s],mode==='mud'?-w*1.168:1-w)
     edits[k]=Math.min(edits[k],baseY[k]-.044*w)
    }
   })
   for(let j=0;j<smoothHeights.length;j+=2)edits[smoothHeights[j]]=smoothHeights[j+1]
   smoothHeights.length=0
  }
  return level
 }
 function grade(items){
  expose();weight.fill(0);pad.fill(0);damp.fill(0)
  const heights=new Map(),edges=[]
  for(const o of items){
   if(o.plan.recipe){
    heights.set(o.id,bed.sample(o.x,o.z)-o.plan.sink)
    continue
   }
   const pts=footprint(o.plan).map(q=>world(o,q)),closed=o.plan.kind!=='wall'
   const {min,max}=extent(pts),well=o.plan.kind==='well'
   const margin=well?.225:o.plan.thickness*.5+.105,exp=1.13+margin
   const samples=[]
   for(let i=0;i<pts.length-(closed?0:1);i++){
    const [x,z]=pts[i],[u,v]=pts[(i+1)%pts.length],count=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/.47))
    for(let j=0;j<count;j++)samples.push(bed.sample(mix(x,u,j/count),mix(z,v,j/count)))
   }
   samples.sort((a,b)=>a-b)
   const level=samples[Math.floor(samples.length*.47)]
   heights.set(o.id,level);edges.push({pts,closed,margin})
   ids(min[0]-exp,max[0]+exp,min[1]-exp,max[1]+exp,(k,x,z)=>{
    const distance=distanceTo(pts,x,z,closed),d=Math.max(0,distance-margin),t=1-smooth(.051,1.08,d)
    if(!t)return
    const patch=level+.014+.009*Math.sin(x*5+.82*z)*Math.sin(z*1.74)
    if(t>weight[k]){pad[k]=patch;weight[k]=t}
    damp[k]=Math.max(damp[k],1-smooth(.03,.46,Math.abs(distance)-margin*.72))
    if(distance<margin)f[3*k+1]=Math.max(f[3*k+1],.986)
   })
  }
  for(let i=0;i<L;i++)if(weight[i]>0){
   p[3*i+1]=mix(edits[i],pad[i],weight[i])
   f[3*i+2]=clamp(f[3*i+2]+damp[i]*.29)
   f[3*i+1]=Math.max(f[3*i+1],damp[i]*.36)
  }
  deposits.lay(items,ids,p,f,h,heights)
  return {heights,edges}
 }
 return {config,n,h,bed,reset,apply,grade,expose}
}

