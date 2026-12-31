// Rock sections. A fracture has a head and a tail. Its lips can settle
// independently, and only the longer fractures split an entire bed packet.
// Positions are normalised to a 23 by 13.6 m working section, not texture UVs.
const sat=t=>Math.max(0,Math.min(1,t))
function ease(t){const a=sat(t);return a*a*(3-2*a)}
const bin=(x,y)=>Math.floor(x/2.5)+Math.floor(y/2.5)*1024
export function fractures(c,N,M,rnd){
 const sea=c.style==='coast'
 const type=c.formation==='fold'?'fold':c.formation==='caldera'?'lava':
   c.style==='arete'?'ridge':c.style==='gorge'?'ravine':
   c.rock==='slate'?'slate':c.rock==='chalk'?'chalk':
   ['limestone','dolomite','tuff'].includes(c.rock)?'karst':c.rock==='basalt'?'basalt':'ridge'
 const bedded=type==='slate'||type==='lava',tilted=type==='fold',lime=type==='karst'
 const ridge=type==='ridge',ravine=type==='ravine',chalk=type==='chalk'
 const range=(l,h)=>l+(h-l)*rnd(),L=sea?121:17
 const table=new Map()
 function keep(f,a,b){
  for(let i=Math.floor((f.cx-a)/2.5);i<=Math.floor((f.cx+a)/2.5);i++)
  for(let j=Math.floor((f.cy-b)/2.5);j<=Math.floor((f.cy+b)/2.5);j++){
   const k=i+j*1024
   if(!table.has(k))table.set(k,[])
   table.get(k).push(f)
  }
 }
 // Rock noses are clipped by three non-parallel fracture planes, not
 // rounded ellipsoids. A broad back connects them into a single volume.
 function plate(cx,cy,angle,len,w,h){
  const u=Math.cos(angle),v=Math.sin(angle)
  const f={cx,cy,u,v,slab:true,len,w,h,top:range(-.28,.28),tip:range(-.31,.31),
   skew:range(-.31,.31),a:range(1.13,3.8),b:range(1.78,4.91),c:range(1.25,4.51),d:range(1.38,4)}
  keep(f,1.58*(Math.abs(len*u)+Math.abs(w*v)),1.58*(Math.abs(w*u)+Math.abs(len*v)))
 }
 function joint(cx,cy,angle,len,w,cut,throwBy=0,bed=false){
  const u=Math.cos(angle),v=Math.sin(angle)
  const flex=range(-.12,.12),buckle=range(-.135,.135)
  const f={cx,cy,u,v,len,w,cut,throwBy,bed,flex,buckle,knee:range(-.55,.55)*len,
   balance:range(-.28,.28),fade:range(.37,.84),scale:range(.64,1.47)}
  const extent=w*4.4+len*(Math.abs(flex)+1.6*Math.abs(buckle))
  keep(f,Math.abs(len*u)+Math.abs(extent*v)+.31,Math.abs(extent*u)+Math.abs(len*v)+.31)
 }
 const angle=(a)=>a*Math.PI/180
 const centre=type==='slate'?angle(-18):type==='lava'?angle(3):tilted?angle(125):ridge?angle(73):angle(94)
 const amplitude=chalk?.52:1
 for(let x=-L;x<L;){
  const span=range(3.21,7.36),dip=centre+range(-.28,.31)+.17*N(x*.13,2.1)
  const y=range(2.4,11.1)
  const bearing=bedded?angle(range(53,114)):tilted?angle(range(103,159)):ridge?angle(range(51,123)):angle(range(63,104))
  const length=range(3.3,9.3),thickness=range(.32,.89)
  joint(x,y,bearing,length,thickness,range(.87,2.24)*amplitude,range(-.64,.64))
  if(rnd()<.64){
   const t=range(-.47,.72)*length
   joint(x+t*Math.cos(bearing),y+t*Math.sin(bearing),bearing+range(-.62,.66),
    length*.51,thickness*.58,range(.46,1.19)*amplitude)
  }
  for(let j=0;j<(chalk?2:4);j++){
   const cx=x+range(-1.3,span),cy=range(-.9,14.4)
   const height=range(.47,1.65)*amplitude
   plate(cx,cy,dip+range(-.31,.37),range(2.24,5.74),range(.68,2.44),height)
   if(rnd()<.68)joint(cx+range(-1.2,1.2),cy,dip+range(-.19,.25),range(1.36,5.16),range(.19,.57),height*.62)
  }
  const dip2=bedded?angle(range(41,137)):angle(range(-46,31))
  for(let j=0;j<4;j++)joint(x+range(-1.5,span),range(.2,13.2),dip2+range(-.22,.21),
   range(1.47,5.6),range(.18,.48),range(.28,1.07)*amplitude,range(-.32,.32))
  x+=span
 }
 // Sedimentary packets pinch out. Slate exposes thin splinter beds
 // beside wider resistant banks, lava reuses a tilted cooling front.
 if(bedded){
  for(let x=-L-3;x<L+5;){
   const width=range(5.1,10.9),theta=centre+range(-.16,.19)
   for(let y=-2;y<16;){
    const space=range(.68,2.33)*(type==='lava'?1.44:1),l=range(2.85,7.72)
    const a=theta+.066*N(.37*y,x)+range(-.057,.068)
    joint(x+range(-2.41,2.57),y,a,l,range(.21,.56),range(.48,1.11),range(-.4,.31),true)
    if(space>1.3&&rnd()<.7)joint(x+range(-2.8,1.35),y+.51,a-.081,l*.66,.23,.49,.14,true)
    y+=space
   }
   x+=width
  }
 }else if(tilted||ridge||lime||ravine){
  for(let x=-L;x<L;){
   const slope=centre+.38*N(x*.18,5.43)+range(-.265,.28),y=range(.41,12.76)
   const count=1+Math.floor(rnd()**1.3*(tilted?4.7:3.2))
   for(let j=0;j<count;j++){
    const t=range(.57,2.26)*j,axis=slope+range(-.124,.126)
    const len=range(1.4,7.3)
    const cx=x+t*Math.sin(axis),cy=y-t*Math.cos(axis)+range(-1.71,1.88)
    joint(cx,cy,axis,len,range(.22,.62),range(.48,1.32),range(-.46,.42))
    if(j===0)plate(cx+.83,cy-.37,axis-.092,len,range(.78,1.9),range(.57,1.55))
   }
   x+=range(2.47,5.87)
  }
 }
 const empty=[]
 function read(x,y){
  let heel=0,cut=0,throwBy=0,wear=0,bite=0
  // Distort a whole packet together. The smaller angular chips are
  // evaluated in its rest space and can never shift as the LOD changes.
  const X=x+.214*M(.41*x,.32*y)+.058*N(x*1.52,y*1.38)
  const Y=y+.173*N(.31*x,.51*y)+.058*M(x*1.1,y*1.51)
  for(const f of table.get(bin(X,Y))||empty){
   const a=X-f.cx,b=Y-f.cy
   const axis=a*f.u+b*f.v,dist=b*f.u-a*f.v
   if(f.slab){
    const u=axis/f.len,v=dist/f.w
    if(Math.abs(u)>1.4||Math.abs(v)>1.4)continue
    const cap=Math.min(1+f.top*u+f.tip*v,f.a*(1-u+.28*v),f.b*(1+u-.21*v),
     f.c*(1-v+f.skew*u),f.d*(1+v+.09*u),2.6*(1.46-Math.abs(.79*u+v)))
    heel=Math.max(heel,f.h*cap)
   }else{
    const t=axis/f.len
    if(Math.abs(t)>=1)continue
    const d=dist-axis*f.flex-Math.max(0,axis-f.knee)*f.buckle
    const thin=1-.33*Math.abs(t)+f.balance*t
    const q=d/(f.w*thin)
    if(Math.abs(q)>3.96)continue
    const fade=ease((1-Math.abs(t))/(1-f.fade))
    const step=ease(1-Math.abs(q)*.255)
    const lip=sat(1-Math.abs(q)*(q>0?f.scale:1.75-f.scale*.68))
    const w=fade*f.cut*thin
    cut=Math.max(cut,w*lip)
    wear+=w*lip
    throwBy+=fade*f.throwBy*(ease(q*1.51+.5)-.5)*step*2
    if(f.bed)bite+=.29*fade*step*Math.max(-1,Math.min(1,q))
   }
  }
  const cleavage=.74*cut+.26*wear
  return {heel,cleavage,throwBy,bite}
 }
 const planes=(x,y)=>{
  const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v
  const p=M(u,v),q=M(u+1,v+1)
  return (a>b?p*(1-a)+M(u+1,v)*(a-b)+q*b:p*(1-b)+M(u,v+1)*(b-a)+q*a)
 }
 function outcrop(x,y){
  const p=read(x,y)
  const a=.43*planes(.24*x+.09*y,.291*y-.044*x)+.225*planes(.56*x-.31*y,.34*y+.29*x)
  const b=.43*planes(.437*x-.13*y,1.32*y+.34*x)+.39*planes(x*1.15+.04*y,.49*y-.1*x)
  const face=.15+Math.min(1.62,p.heel)-.47+.93*p.throwBy+p.bite
  const shear=p.cleavage*(.82+.37*c.wear)
  return face-shear+a+(.21+.21*c.wear)*b+.073*N(x*1.34,y*1.91)+.051*M(x*2.7,y*2.6)
 }
 return {read,planes,outcrop}
}
