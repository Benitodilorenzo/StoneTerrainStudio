// Coordinates are metres on X/Z, optional third component is top height.
import {noise,smooth,clamp} from './reliefraum.mjs'
import {labels} from './sorten.mjs'
const vector=(a,b)=>[b[0]-a[0],b[1]-a[1]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const turn=(a,b,c)=>cross(vector(a,b),vector(b,c))
import {scars} from './abbruch.mjs'
const check=(condition,text)=>{if(!condition)throw Error(text)}
const num=(n,a,b,label)=>{check(Number.isFinite(n)&&n>=a&&n<=b,label+' must be between '+a+' and '+b+'.');return n}
const hit=(a,b,c,d)=>turn(a,b,c)*turn(a,b,d)<=0&&turn(c,d,a)*turn(c,d,b)<=0&&
 [0,1].every(k=>Math.max(Math.min(a[k],b[k]),Math.min(c[k],d[k]))<=Math.min(Math.max(a[k],b[k]),Math.max(c[k],d[k])))
export const sampleHouse={kind:'house',points:[[-4,2.7],[4,2.7],[4,-2.7],[-4,-2.7]],height:2.87,thickness:.48,trim:'stone',roof:'none',rise:2.05,
 openings:[{kind:'door',edge:0,at:3.12,width:1.04,height:2.08},{kind:'window',edge:0,at:1.12},{kind:'window',edge:0,at:6.25,width:1.14},
 {kind:'arch',edge:1,at:2.7,width:1.23,height:2.18},{kind:'window',edge:2,at:4.7},{kind:'round',edge:3,at:2.7,width:.84}]}
export const sampleWall={kind:'wall',height:2.65,thickness:.55,points:[[-6,-1,1.18],[-3.4,1.4,2.46],[2.5,1.4,3.8],[5,.5,2.36],[6,-2,1.18]],
 openings:[{kind:'arch',edge:1,at:2.44,width:1.78,height:2.22},{kind:'round',edge:1,at:4.65,width:.77,sill:1.65}]}
export function normalize(input){
 check(input&&['house','wall'].includes(input.kind),'kind must be house or wall.')
 const {kind}=input,closed=kind==='house',height=num(input.height??(closed?2.9:1.65),.58,8,'Height')
 const thickness=num(input.thickness??.48,.2,1.2,'Wall thickness')
 check(Array.isArray(input.points),'Provide points as a list of [x,z] pairs.')
 const points=input.points.map(p=>{
  check(Array.isArray(p)&&(p.length===2||p.length===3),'Use [x,z] or [x,z,height] for each corner.')
  return [num(p[0],-5000,5000,'X'),num(p[1],-5000,5000,'Z'),num(p[2]??height,.58,8,'Edge height')]
 })
 if(closed&&points.length>2&&Math.hypot(...vector(points[0],points.at(-1)))<.03)points.pop()
 const N=points.length
 check(N>=(closed?3:2)&&N<=24,'Use '+(closed?3:2)+' to 24 corners.')
 const edges=points.slice(0,closed?N:N-1).map((a,i)=>{
  const b=points[(i+1)%N],v=vector(a,b),length=Math.hypot(...v)
  check(length>Math.max(.5,thickness*.86)&&length<=36,'Edge '+i+' is too short or exceeds 36 m.')
  return {a,b,length,unit:v.map(x=>x/length),index:i,holes:[]}
 })
 let A=0,rect=closed&&N===4,convex=true
 for(const e of edges){
  const n=edges[e.index+1]||(closed&&edges[0])
  A+=cross(e.a,e.b)
  if(n){
   check(dot(e.unit,n.unit)>-.895,'Acute corner at edge '+e.index+' aufweiten.')
   rect&&=Math.abs(dot(e.unit,n.unit))<.035
  }
  for(const z of edges.slice(e.index+2)){
   if(closed&&e.index===0&&z===edges.at(-1))continue
   check(!hit(e.a,e.b,z.a,z.b),'Edges '+e.index+' and '+z.index+' intersect.')
  }
 }
 if(closed){
  check(Math.abs(A)>3,'House footprint too small.')
  convex=edges.every((e,i)=>cross(e.unit,edges[(i+1)%N].unit)*A>=-.00001)
 }
 const extent=i=>{const a=points.map(p=>p[i]);return [Math.min(...a),Math.max(...a)]}
 const [x0,x1]=extent(0),[z0,z1]=extent(1)
 const perimeter=edges.reduce((s,e)=>s+e.length,0)
 check(perimeter<=104,'Limit the total wall length to 104 m per design.')
 const roof=input.roof==='auto'?(!closed?'none':rect?'gable':convex?'hip':'flat'):(input.roof??'none')
 check(['none','gable','hip','flat'].includes(roof),'Invalid roof type.')
 check(roof==='none'||closed,'An open wall cannot have a roof.')
 check(!closed||roof==='none'||points.every(p=>Math.abs(p[2]-height)<.001),'A roof requires a uniform eave height.')
 check(roof!=='gable'||rect,'Use four right angles for a gable roof or set roof to auto.')
 check(roof!=='hip'||convex,'A pyramid roof requires a convex plan.')
 const rise=num(input.rise??1.8,.25,6,'Roof height'),seed=num(input.seed??374,0,2147483647,'Seed')
 const rock=input.rock??'gneiss'
 check(Number.isInteger(seed)&&Object.hasOwn(labels,rock),'Invalid seed or rock type.')
 const joint=(a,b)=>!a||!b?0:cross(a.unit,b.unit)/(1+dot(a.unit,b.unit))
 for(const e of edges){
  e.left=joint(edges[e.index-1]||(closed&&edges.at(-1)),e)
  e.right=joint(e,edges[e.index+1]||(closed&&edges[0]))
  check(e.length>thickness*.5*Math.abs(e.left+e.right)+.15,'Bend too tight at edge '+e.index+'.')
  e.out=closed&&A>0?-1:1
 }
 const list=input.openings??(closed?edges.flatMap((e,i)=>e.length>2.2&&height>2.4?[{edge:i,kind:i?'window':'door',at:e.length*.5}]:[]):[])
 check(Array.isArray(list)&&list.length<=64,'Maximum 64 openings per design.')
 const openings=list.map((o,i)=>{
  check(o&&Number.isInteger(o.edge)&&edges[o.edge],'Edge number for opening '+i+' is invalid.')
  const e=edges[o.edge],kind=o.kind
  check(['door','window','arch','round'].includes(kind),'Specify door, window, arch or round.')
  const window=kind==='window'||kind==='round',w=num(o.width??(window?.84:1.1),.21,8,'Opening width')
  const h=kind==='round'?w:num(o.height??(window?.82:2.05),.2,7.8,'Opening height')
  const sill=num(o.sill??(window?1.06:0),0,7,'Sill height'),at=num(o.at??e.length/2,0,e.length,'Offset along edge '+o.edge)
  const l=at-w/2,r=at+w/2
  check(l>.077+Math.abs(e.left)*thickness/2&&r<e.length-.077-Math.abs(e.right)*thickness/2,'Opening overlaps the corner at edge '+o.edge+'.')
  const limit=e.a[2]+(e.b[2]-e.a[2])*(e.a[2]<e.b[2]?l:r)/e.length
  check(sill+h+.08<limit&&(kind!=='arch'||h>w/2+.055)&&(kind!=='round'||sill>.04),'Opening '+i+' exceeds wall height.')
  check(e.holes.every(t=>Math.abs(t.mid+e.length/2-at)>t.r+w/2+.1),'Overlapping openings on edge '+o.edge+'.')
  const round=kind==='round',arch=kind==='arch'||round
  e.holes.push({mid:at-e.length/2,r:w/2,cap:sill+h-(arch?w/2:0),sill,arch,round})
  return {kind,edge:o.edge,at,width:w,height:h,sill}
 })
 const bond=input.bond??'mixed',trim=input.trim??'stone',coping=input.coping??false
 check(['mixed','slabs','field','courses','river'].includes(bond),'Unknown masonry bond.')
 check(['stone','wood','frame'].includes(trim),'Choose a stone, wood or timber frame.')
 check(typeof coping==='boolean'&&(!coping||!closed),'Coping requires an open wall.')
 const crown=input.crown??'plain'
 check(['plain','broken','gable','battlements'].includes(crown),'Invalid wall top.')
 check(crown==='plain'||roof==='none','Use an open roof for a custom gable or broken wall.')
 check(crown!=='gable'||rect,'Stone gables require four right angles.')
 const spec={kind,bond,trim,coping,crown,points:points.map(p=>p[2]===height?p.slice(0,2):p),height,thickness,roof,rise,seed,rock,openings}
 const damage=scars(input.damage)
 if(damage.length)spec.damage=damage
 if(closed){
  spec.covering=input.covering??'shingles'
  spec.roofAge=num(input.roofAge??.79,0,1,'Roof age')
  check(['shingles','thatch'].includes(spec.covering),'Specify shingles or thatch.')
 }
 for(const [k,d] of Object.entries({block:.395,wear:.58,moss:.28,wet:.09,life:.8,light:35}))spec[k]=num(input[k]??d,...(k==='block'?[.18,.81]:k==='light'?[6,76]:[0,1]),k)
 // A single profile feeds the detailed face, its proxy, the top surface
 // and the coping. Profile controls never cut through an aperture.
 let maximum=extent(2)[1]
 if(trim==='wood'||trim==='frame'){
  spec.shutters=input.shutters??false
  check(typeof spec.shutters==='boolean','Shutters must be true or false.')
 }
 if(trim==='frame'){
  spec.bay=num(input.bay??1.48,.61,3.8,'Bay width')
  spec.brace=input.brace??'diagonal'
  check(['diagonal','cross','knee'].includes(spec.brace),'Check bracing type.')
 }
 const oakGable=trim==='frame'&&roof==='gable'
 if(crown==='battlements'){
  spec.coping=false
  spec.merlon=num(input.merlon??.906,.44,1.58,'Merlon height')
  spec.pitch=num(input.pitch??2.16,1.32,3.8,'Merlon spacing')
  spec.walkWidth=num(input.walkWidth??1.19,.47,1.86,'Walkway width')
  spec.walk=input.walk??true;spec.buttress=input.buttress??true
  check(typeof spec.walk==='boolean'&&typeof spec.buttress==='boolean','The wall walk and buttress options must be booleans.')
  maximum+=spec.merlon+.12
 }else if(crown!=='plain'||oakGable){
  const N=noise(seed+443)
  for(const e of edges){
   if((crown==='gable'||oakGable)&&e.index%2===0)continue
   const L=e.length,div=crown==='gable'||oakGable?2:Math.max(4,Math.ceil(L/.244))
   const cap=Array.from({length:div+1},(_,j)=>{
    const t=j/div,s=L*t,y=e.a[2]+(e.b[2]-e.a[2])*t
    if(!j||j===div)return y
    if(oakGable)return y+rise+thickness*rise/L+.041
    if(crown==='gable')return y+rise
    const end=smooth(.23,Math.min(1.37,L/3)+.27,Math.min(s,L-s))
    const split=.32+.315*N(e.index*21+s*.398,2.1)+.09*N(s*1.52,e.index)+.073*N(s*6.4,1.3)
    const bite=Math.max(0,Math.round(split*y*spec.wear/.161)*.161)
    let top=Math.max(.31,y-end*bite)
    for(const h of e.holes){
     const x=Math.abs(s-h.mid-L*.5),area=Math.max(0,x-h.r-.28)
     const roof=h.cap+(h.arch?h.r:0)+Math.min(.38,h.r*.59)+.115
     top=Math.max(top,Math.min(y,roof-area*1.24))
    }
    return top
   })
   e.profile=cap
   const lo=Math.min(.205*L,Math.abs(e.left)*(thickness*.5+.047)),hi=Math.min(.205*L,Math.abs(e.right)*(thickness*.5+.047))
   const t0=L-lo-hi
   e.ends=[lo,L-hi];e.knots=cap.map((_,j)=>lo+j*t0/div)
   e.top=s=>{const f=clamp((s-lo)/t0)*div,t=Math.min(div-1,Math.floor(f));return cap[t]+(f-t)*(cap[t+1]-cap[t])}
   maximum=Math.max(maximum,...cap)
  }
 }
 return {spec,edges,points,center:[(x0+x1)/2,(z0+z1)/2],span:[x1-x0,z1-z0],perimeter,maximum}
}
