import {turnedEarth,windrow} from './schollen.mjs'
import {clamp,smooth,mix,noise} from './reliefraum.mjs'
// Physical units. The same lattice supplies visual, contact and wetness samples.
// scan,micro contrast, vertical travel under load, scatter, surface tint
export const soils={
 forest:['Forest floor','forest_ground_04',.026,.061,'leaf',[.88,.89,.73]],
 leaves:['Autumn leaves','forest_leaves_03',.032,.073,'leaf',[1,.86,.72]],
 field:['Plowed field','farm_soil',.038,.086,'sprout',[.81,.69,.53]],
 meadow:['Meadow','sparse_grass',.027,.049,'grass',[.84,.93,.72]],
 earth:['Brown earth','brown_mud_02',.023,.074,'earth',[.99,.89,.79]],
 clay:['Clay and mud','brown_mud_02',.015,.104,'earth',[.93,.75,.66]],
 sand:['River sand','sand_02',.012,.077,'sand',[.96,.89,.8]],
 snow:['Powder snow','snow_03', .008,.107,'snow',[1.1,1.14,1.21]]
}
export function terrain(c,read=()=>.5,n=196){
 const {width:X,depth:Z,seed,style,soft,press,relief,wet}=c
 const soil=soils[style],N=noise(seed),W=n+1,L=W*W,q=new Float32Array(L)
 const positions=new Float32Array(L*3),indices=new (L>65535?Uint32Array:Uint16Array)(n*n*6),fields=new Float32Array(L*3)
 const clods=style==='field'?new Float32Array(L):null
 const tracks=new Float32Array(L),u=X/n,v=Z/n
 const organic=['forest','leaves','meadow'].includes(style)
 const moist=style==='clay'
 const path=(x,z)=>Math.abs(x-.42*Math.sin(.84*z+.31*seed)-.22*z)
 let k=0
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const h=j*W+i,x=u*i-X/2,z=v*j-Z/2
  const p=x+.32*N(x*.43,z*.39),r=z+.27*N(.57*x,.48*z+.8)
  const drift=N(p*.61,r*.59),clump=N(1.33*p,1.26*r),crumble=N(x*4.8,z*5.2)
  const lane=(1-smooth(.11,.86,path(x,z)+.16*clump+.073*crumble))*c.path
  let base=(.34*N(.24*p,.28*r)+.133*drift+.063*clump+.033*N(p*2.7,r*2.8)+.014*crumble)
  // Soft soils keep broad swell and suppress small high-curvature outcrops.
  base=relief*(base*(1-.38*lane)-.111*lane)
  if(organic){
   const mat=Math.max(0,clump*.66+drift*.48+.32*crumble)
   base+=.073*relief*mat*(1-lane)
  }
  if(style==='field'){
   const row=turnedEarth(N,x,z,clump,crumble,Math.max(u,v))
   base=base*.47+relief*row.y*(1-lane)
   clods[h]=relief*row.broken*(1-lane)*(1-.29*soft)
  }
  if(style==='sand')base=base*.47+relief*windrow(N,x,z,drift,clump,Math.max(u,v))
  if(style==='snow')base=.61*base+relief*(.088*N(.78*p,.92*r)+.12)
  if(moist)base*=.49
  q[h]=base
  positions[3*h]=x;positions[3*h+2]=z
  const cover=clamp(.53+.52*clump+.27*crumble+.32*drift-lane*.86)
  fields.set([cover,lane,clamp(.16-.82*base+.19*drift+.08*crumble)],h*3)
  if(i<n&&j<n){
   const a=h,b=h+1,d=h+W,e=d+1
   indices.set((i+j)%2?[a,d,e,a,e,b]:[a,d,b,b,d,e],k);k+=6
  }
 }
 // Compact two-scale kernel, preserving continuity as softness slides.
 let smoothQ=q.slice(),tmp=new Float32Array(L)
 for(let s=0;s<4;s++){
  const span=s<2?1:2
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const h=j*W+i,dx=Math.min(i,n-i,span),dz=W*Math.min(j,n-j,span)
   tmp[h]=.32*smoothQ[h]+.17*(smoothQ[h-dx]+smoothQ[h+dx]+smoothQ[h-dz]+smoothQ[h+dz])
  }
  ;[smoothQ,tmp]=[tmp,smoothQ]
 }
 for(let h=0;h<L;h++){
  const x=positions[3*h],z=positions[3*h+2]
  q[h]=mix(q[h],smoothQ[h],soft)+soil[2]*(read(x/2.1,-z/2.1)-.5)*(1-.67*soft)
  if(clods)q[h]+=clods[h]
 }
 const taps=(x,z,out)=>{
  const a=clamp(x/u+n*.5,0,n),b=clamp(z/v+n*.5,0,n),i=Math.min(n-1,Math.floor(a)),j=Math.min(n-1,Math.floor(b)),h=j*W+i,t=a-i,w=b-j
  // Barycentric evaluation follows the alternating diagonal of the actual mesh.
  const blend=(arr,offset)=>{
   const A=arr[3*h+offset],B=arr[3*(h+1)+offset],C=arr[3*(h+W)+offset],D=arr[3*(h+W+1)+offset]
   return (i+j)%2?(t<w?A*(1-w)+C*(w-t)+D*t:A*(1-t)+B*(t-w)+D*w):
   (t+w<1?A*(1-t-w)+B*t+C*w:D*(t+w-1)+C*(1-t)+B*(1-w))
  }
  const height=blend(positions,1)
  if(out)Object.assign(out,{height,cover:blend(fields,0),wear:blend(fields,1),wet:blend(fields,2),material:style})
  return height
 }
 const reset=()=>{
  tracks.fill(0)
  for(let h=0;h<L;h++){
   positions[3*h+1]=q[h]
   fields[3*h+2]=clamp(wet*(.79+.65*fields[3*h+2])+(moist?.18:0))
  }
 }
 const paint=(x,z,r,force=1,mode='press',angle=0)=>{
  const cs=Math.cos(angle),sn=Math.sin(angle)
  for(let j=Math.max(0,Math.floor((z-2*r)/v+n/2));j<=Math.min(n,(z+2*r)/v+n/2);j++)
  for(let i=Math.max(0,Math.floor((x-2*r)/u+n/2));i<=Math.min(n,(x+2*r)/u+n/2);i++){
   const h=j*W+i,dx=(positions[3*h]-x)/r,dz=(positions[3*h+2]-z)/r
   let d=Math.hypot(dx,dz)
   const shaped=mode==='foot'
   if(shaped){
    const a=dx*cs-dz*sn,b=dx*sn+dz*cs
    d=Math.min(Math.hypot(a*2.35,(b-.42)*2.02),Math.hypot((a-.035)*2.07,(b+.37)*1.47))
   }
   if(d>=1.55)continue
   const impact=1-smooth(shaped?.22:.07,shaped?1.31:1.06,d)
   const rim=(1-smooth(0,.37,Math.abs(d-1.26)))*.125
   const depth=soil[3]*press
   const add=mode==='lift'?impact*depth:mode==='wet'?0:depth*(rim-impact)
   tracks[h]=clamp(tracks[h]+force*add,-1.92*depth,depth*2.5)
   positions[h*3+1]=q[h]+tracks[h]
   fields[h*3+2]=clamp(fields[h*3+2]+(mode==='wet'?.68:.09)*impact*force)
   fields[h*3+1]=Math.max(fields[h*3+1],impact*.89*force)
  }
 }
 reset()
 return {positions,indices,fields,sample:taps,paint,path}
}

