// Coordinates are in metres. Only lattice cells actually touched by a boot
// receive additional vertices. Each transition cell fans into the fine edge
// so a raking camera cannot see a crack or an overlapping decal.
import {clamp,smooth,mix} from './reliefraum.mjs'
import {soils} from './boden.mjs'
const sq=x=>x*x
const ellipse=(x,y,a,b)=>Math.sqrt(sq(x/a)+sq(y/b))
export function pressure(u,v,side,phase=0){
 const x=u*side,y=v
 // The medial arch is shallower and narrower. The outer edge joins heel to forefoot.
 const w=.021*Math.sin(y*29.6+phase)*Math.cos(14*x+y*7)+.018*Math.cos(y*41+4.4*x)
 const toe=ellipse(x+.026-.048*y,y-.478,.363,.497)
 const pad=ellipse(x-.019,y-.149,.366,.382)
 const heel=ellipse(x-.016,y+.607,.296,.351)
 const mid=ellipse(x-.077,y+.193,.224,.506)
 const outline=Math.min(toe,pad,heel,mid)+w
 if(outline>1.54)return [0,0,0]
 const bed=1-smooth(.582,1.12,outline)
 const lip=(1-smooth(.0,.314,Math.abs(outline-1.168)))*(.179+.069*Math.sin(y*23.1+phase))
 const bridge=1-smooth(.21,.57,Math.abs(y+.188))
 const arch=bridge*(1-smooth(-.204,.265,x))*.841
 const ball=.92+.063*Math.cos(4.4*y)+.037*side*x
 const step=ball*(1-arch)-.083*smooth(.79,.957,Math.abs(y))
 // Rounded old leather tread, worn across the sole, slightly stronger at the heel.
 const gap=1-smooth(.009,.058,Math.abs(y+.408))
 const grooves=(.5+.5*Math.cos(y*48+6*x*x+phase))**3
 const heelMark=smooth(.41,.718,-y)
 const texture=gap*.154+grooves*.039+heelMark*.038
 return [bed*clamp(step-texture),lip,bed]
}
export function fromStamps(stamps){
 const result=[]
 for(const event of stamps)if(event[4]==='foot'){
  const [x,z,r,power,kind,angle]=event
  result.push([x,z,r,power,angle,result.length%2?-1:1])
 }
 return result
}
export function fromStrokes(marks){
 const out=[]
 for(const s of marks)if(s.mode==='foot')for(const [x,z,angle=0,side=1] of s.points)out.push([x,z,s.radius,s.power,angle,side<0?-1:1])
 return out
}
export function imprints(config,floor,marks){
 const {width:X,depth:Z,style}=config
 const n=Math.round(Math.sqrt(floor.positions.length/3))-1,W=n+1,V=X/n,U=Z/n
 if(!marks.length)return {...floor,pressure:new Float32Array(floor.positions.length/3*2),detail:{cells:0,triangles:0,compression:0}}
 const marksByCell=new Map(),W0=n*n
 const ocean=style==='clay',snow=style==='snow',sand=style==='sand',grass=style==='meadow'
 const push=(id,obj)=>{
  let list=marksByCell.get(id)
  if(!list){list=[];marksByCell.set(id,list)}
  // Saturation is reached after a few steps at the same spot.
  if(list.length===9)list.shift()
  list.push(obj)
 }
 for(let k=0;k<marks.length;k++){
  const [x,z,r0,force,angle,side]=marks[k],r=clamp(r0,.071,.267),cs=Math.cos(angle),sn=Math.sin(angle)
  const l=r*(.632*Math.abs(cs)+1.35*Math.abs(sn)),d=r*(.632*Math.abs(sn)+1.35*Math.abs(cs))
  const obj={x,z,r,force,cs,sn,side,seed:(x+3.1*z)*7.29,level:floor.sample(x,z)}
  const a=Math.max(0,Math.floor((x-l)/V+n/2)),b=Math.min(n-1,Math.floor((x+l)/V+n/2))
  const c=Math.max(0,Math.floor((z-d)/U+n/2)),e=Math.min(n-1,Math.floor((z+d)/U+n/2))
  for(let j=c;j<=e;j++)for(let i=a;i<=b;i++){
   const dx=((i+.5)*V-X*.5)-x,dz=((j+.5)*U-Z*.5)-z
   if(Math.abs(dx*cs-dz*sn)>.616*r+(V*Math.abs(cs)+U*Math.abs(sn))*.503)continue
   if(Math.abs(dx*sn+dz*cs)>1.241*r+(V*Math.abs(sn)+U*Math.abs(cs))*.503)continue
   push(j*n+i,obj)
  }
 }
 const K=marksByCell.size,step=Math.max(1,Math.min(64,Math.round(Math.max(V,U)/.013),Math.floor(Math.sqrt(100000/Math.max(1,K)))))
 const M=n*step+1,source=W*W,max=source+K*((step+1)**2+step*step+6)
 const indices=new (max>65535?Uint32Array:Uint16Array)(n*n*6+K*(step*step*12+step*28+48))
 const positions=new Float32Array(max*3),fields=new Float32Array(max*3),pore=new Float32Array(max*2)
 positions.set(floor.positions);fields.set(floor.fields)
 const slots=new Map(),spot={},packed=new Map()
 let p=source,at=0,deepest=0
 function vertex(i,j,list,bypass=false){
  const key=i+M*j
  if(!bypass&&slots.has(key))return slots.get(key)
  const x=i*V/step-X/2,z=j*U/step-Z/2,prior=i%step===0&&j%step===0
  const idx=prior?i/step+j/step*W:p++
  if(!bypass)slots.set(key,idx)
  const y=floor.sample(x,z,spot),wet=spot.wet
  let lift=0,indent=0,stamp=0,fill=0,waterY=-Infinity
  for(const a of list){
   const dx=(x-a.x)/a.r,dz=(z-a.z)/a.r
   const u=dx*a.cs-dz*a.sn,v=-dx*a.sn-dz*a.cs
   if(Math.abs(u)>.642||Math.abs(v)>1.26)continue
   const [mass,lip,mask]=pressure(u,v,a.side,a.seed)
   if(!(mass+lip+mask))continue
   const mult=snow?1.03:ocean?.789+.316*wet:sand?.75:grass?.342:.416+.46*wet
   const fragile=soils[style][3]*config.press*mult
   const power=Math.min(1.24,a.force)*(.61+.39*config.soft)*(snow?.927:.815)
   const travel=fragile*power*mass
   const extra=(1-smooth(.277,1.6,Math.abs(y-a.level)/a.r))*.73
   // The sole presses on high spots first. Moist clay yields, then a small
   // fraction of the displaced material climbs up around the rim.
   indent=Math.min(1.18*fragile,Math.max(indent,travel+mask*(y-a.level)*extra)+.167*Math.min(indent,travel))
   lift=Math.max(lift,fragile*lip*power*(snow?1.18:sand?.915:1.04))
   stamp=Math.max(stamp,mask*clamp(power*1.35))
   const fluid=(!snow&&!sand?smooth(.628,.922,wet):0),level=a.level-fragile*power*(.749-.447*fluid)
   const pool=fluid*smooth(-.004,.005,level-y+indent)*mask
   if(pool>fill){fill=pool;waterY=level}
  }
  deepest=Math.max(deepest,indent)
  positions.set([x,fill?mix(y-indent+lift,waterY,fill):y-indent+lift,z],3*idx)
  fields.set([Math.min(spot.cover,1-stamp),Math.max(spot.wear,stamp*.98),clamp(wet+stamp*(snow?.058:.205))],3*idx)
  pore.set([stamp,fill],2*idx)
  return idx
 }
 const triangle=(a,b,c)=>{indices[at++]=a;indices[at++]=b;indices[at++]=c}
 const quad=(a,b,c,d,flip)=>{
  if(flip){triangle(a,c,d);triangle(a,d,b)}
  else{triangle(a,c,b);triangle(b,c,d)}
 }
 const ring=new Set(),leaves=new Map()
 for(const [cell,list] of marksByCell){
  const row=Math.floor(cell/n),col=cell-row*n,sub=[]
  if(col>0)ring.add(cell-1)
  if(col<n-1)ring.add(cell+1)
  if(row>0)ring.add(cell-n)
  if(row<n-1)ring.add(cell+n)
  // Stop subdividing as soon as the cell can affect neither the print nor
  // its displaced rim. Interior low-curvature cells usually cost just two faces.
  function divide(i,j,w,h){
   if(w>1||h>1){
    const x=(i+.5*w)*V/step-X/2,z=(j+.5*h)*U/step-Z/2
    const radius=.5*Math.hypot(w*V,h*U)/step
    let fine=false
    for(const a of list){
     const u=((x-a.x)*a.cs-(z-a.z)*a.sn)*a.side
     const v=-(x-a.x)*a.sn-(z-a.z)*a.cs
     const edge=Math.min(Math.hypot(u-.013*a.r,Math.max(0,Math.abs(v-.311*a.r)-.197*a.r)),Math.hypot(u-.021*a.r,v+.365*a.r),Math.hypot(u-.016*a.r,v+.602*a.r))
     if(edge>radius+.503*a.r||Math.abs(v)>radius+1.184*a.r)continue
     if(radius<.021&&Math.abs(v-.404*a.r)<.033&&Math.abs(u)<.021)continue
     fine=true;break
    }
    if(fine){
     const l=Math.max(1,w>>1),t=Math.max(1,h>>1)
     divide(i,j,l,t)
     if(w>1)divide(i+l,j,w-l,t)
     if(h>1)divide(i,j+t,l,h-t)
     if(w>1&&h>1)divide(i+l,j+t,w-l,h-t)
     return
    }
   }
   const a=vertex(i,j,list),b=vertex(i+w,j,list),c=vertex(i,j+h,list),d=vertex(i+w,j+h,list)
   sub.push(i,j,w,h,a,b,c,d)
  }
  divide(col*step,row*step,step,step)
  leaves.set(cell,sub)
 }
 function sew(i,j,w,h,a,b,c,d,list,flip){
  if(w===1&&h===1){quad(a,b,c,d,flip);return}
  const verts=[a]
  const edge=(x,y,n,u)=>{
   for(let k=1;k<n;k++){
    const t=slots.get(x+M*y+k*u)
    if(t!==undefined)verts.push(t)
   }
  }
  edge(i,j,h,M);verts.push(c)
  edge(i,j+h,w,1);verts.push(d)
  edge(i+w,j+h,h,-M);verts.push(b)
  edge(i+w,j,w,-1)
  if(verts.length===4){quad(a,b,c,d,flip);return}
  const ctr=vertex(i+w*.5,j+h*.5,list,true)
  for(let k=0;k<verts.length;k++)triangle(ctr,verts[k],verts[(k+1)%verts.length])
 }
 for(let cell=0;cell<W0;cell++){
  const j=Math.floor(cell/n),i=cell%n,a=j*W+i,offset=at
  const lines=leaves.get(cell)
  if(lines){
   const marks=marksByCell.get(cell)
   for(let k=0;k<lines.length;k+=8)sew(lines[k],lines[k+1],lines[k+2],lines[k+3],lines[k+4],lines[k+5],lines[k+6],lines[k+7],marks,(lines[k]+lines[k+1])%2)
  }else if(ring.has(cell))sew(i*step,j*step,step,step,a,a+1,a+W,a+W+1,[],(i+j)%2)
  else{quad(a,a+1,a+W,a+W+1,(i+j)%2);continue}
  packed.set(cell,[offset,at])
 }
 if(p>max||at>indices.length)throw Error('Track resolution exceeds available buffers.')
 function sample(x,z,out){
  const X0=clamp((x+X/2)/V,0,n),Z0=clamp((z+Z/2)/U,0,n)
  const i=Math.min(n-1,Math.floor(X0)),j=Math.min(n-1,Math.floor(Z0))
  const row=packed.get(i+n*j)
  if(!row)return floor.sample(x,z,out)
  for(let k=row[0];k<row[1];k+=3){
   const a=indices[k],b=indices[k+1],c=indices[k+2]
   const x0=positions[3*a],z0=positions[3*a+2]
   const ux=positions[3*b]-x0,uz=positions[3*b+2]-z0,vx=positions[3*c]-x0,vz=positions[3*c+2]-z0
   const D=ux*vz-uz*vx,U=((x-x0)*vz-(z-z0)*vx)/D,V=(ux*(z-z0)-uz*(x-x0))/D
   if(U<-.00001||V<-.00001||U+V>1.00001)continue
   const read=(arr,offset,stride=3)=>arr[a*stride+offset]*(1-U-V)+arr[b*stride+offset]*U+arr[c*stride+offset]*V
   const height=read(positions,1)
   if(out)Object.assign(out,{height,material:style,cover:read(fields,0),wear:read(fields,1),wet:read(fields,2),compression:read(pore,0,2),pooling:read(pore,1,2)})
   return height
  }
  return floor.sample(x,z,out)
 }
 return {positions:positions.subarray(0,p*3),indices:indices.subarray(0,at),fields:fields.subarray(0,p*3),pressure:pore.subarray(0,p*2),sample,path:floor.path,
  detail:{cells:K,extraTriangles:at/3-2*n*n,stepMm:Math.round(Math.max(V,U)/step*1000),compression:deepest}}
}
