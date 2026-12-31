import {fractures} from './bruchfeld.mjs'
// Distances in metres. Independent of renderer. +Y up, the front faces +Z.
export const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v))
export function smooth(a,b,v){const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export function rng(seed){
 let x=seed|0
 return ()=>{x=x+0x6d2b79f5|0;let t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}
}
export const mix=(a,b,t)=>a+(b-a)*t
export function noise(seed){
 const random=rng(seed),map=Float32Array.from({length:65536},()=>2*random()-1)
 const f=(i,j)=>map[(i&255)+((j&255)<<8)]
 return (x,z)=>{
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,h=u*u*(3-2*u)
  return mix(mix(f(i,j),f(i+1,j),h),mix(f(i,j+1),f(i+1,j+1),h),v*v*(3-2*v))
 }
}
export const smax=(a,b,r)=>{const q=Math.max(r-Math.abs(a-b),0);return Math.max(a,b)+q*q*.25/r}
export function density(mask){
 const n=Math.sqrt(mask.length)
 if(!Number.isInteger(n)||n<4||n>1024)throw Error('Invalid outline')
 // Chamfer distance on a padded grid. Padding also closes shapes drawn to the edge.
 const m=n+2,b=new Uint8Array(m*m),d=new Float32Array(m*m)
 for(let z=0;z<n;z++)for(let x=0;x<n;x++)b[(z+1)*m+x+1]=mask[z*n+x]>0?1:0
 for(let k=0;k<b.length;k++)d[k]=(k>=m&&k<m*(m-1)&&k%m>0&&k%m<m-1&&(b[k-1]!==b[k]||b[k+1]!==b[k]||b[k-m]!==b[k]||b[k+m]!==b[k]))?.5:n
 for(const sign of [1,-1])for(let i=1;i<=n;i++)for(let j=1;j<=n;j++){
  const k=sign===1?i*m+j:(n+1-i)*m+n+1-j
  d[k]=Math.min(d[k],d[k-sign]+1,d[k-m*sign]+1,d[k-m*sign-1]+1.4142,d[k-m*sign+1]+1.4142)
 }
 for(let k=0;k<b.length;k++)d[k]*=(b[k]?-2:2)/n
 return (u,v)=>{
  const x=clamp(.5+(1+u)*n*.5,0,n+.9999),y=clamp(.5+(1-v)*n*.5,0,n+.9999)
  const i=x|0,j=y|0,k=i+j*m
  return mix(mix(d[k],d[k+1],x-i),mix(d[k+m],d[k+m+1],x-i),y-j)+Math.max(0,Math.abs(u)-1,Math.abs(v)-1)
 }
}
// Surface nets. A single shared vertex per intersected cell, cyclic edge quads.
export function extract(size,cells,fn,connected=false){
 const [nx,ny,nz]=cells.map(q=>q+5),slice=nx*ny,L=slice*nz
 const delta=[1,nx,slice],corner=Array.from({length:8},(_,a)=>(a&1)+((a>>1)&1)*nx+(a>>2)*slice)
 const edges=[]
 for(let a=0;a<8;a++)for(let e=0;e<3;e++)if(!(a&(1<<e)))edges.push([a,a+(1<<e)])
 const g=new Float32Array(L).fill(1),ids=new Int32Array(L).fill(-1)
 const p=[],t=[],sx=size[0]/cells[0],sy=size[1]/cells[1],sz=size[2]/cells[2]
 const xx=i=>(i-2)*sx-size[0]/2,yy=j=>(j-2)*sy,zz=k=>(k-2)*sz-size[2]/2
 for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
  const k=x+y*nx+z*slice
  g[k]=fn(xx(x),yy(y),zz(z),x,y)
 }
 if(connected){
  // Cull disconnected specks before meshing. Only a connected volume is a usable stone.
  const queue=new Int32Array(L)
  let biggest=0,start=0
  for(let k=0;k<L;k++)if(g[k]<0&&ids[k]===-1){
   let head=0,end=1
   ids[k]=k;queue[0]=k
   while(head<end){
    const j=queue[head++]
    for(const a of delta)for(let q=j-a;q<=j+a;q+=2*a)if(ids[q]===-1&&g[q]<0){ids[q]=k;queue[end++]=q}
   }
   if(end>biggest){biggest=end;start=k}
  }
  for(let k=0;k<L;k++)if(ids[k]>=0&&ids[k]!==start)g[k]=Math.abs(g[k])
  ids.fill(-1)
 }
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const k=x+y*nx+z*slice
  let mask=0
  for(let a=0;a<8;a++)if(g[k+corner[a]]<0)mask|=1<<a
  if(mask===0||mask===255)continue
  let u=0,v=0,w=0,count=0
  for(const [a,b] of edges){
   if(!(((mask>>a)^(mask>>b))&1))continue
   const h=g[k+corner[a]],r=h/(h-g[k+corner[b]])
   u+=(a&1)+(b-a===1?r:0);v+=((a>>1)&1)+(b-a===2?r:0);w+=(a>>2)+(b-a===4?r:0);count++
  }
  const id=ids[k]=p.length/3
  p.push(xx(x+clamp(u/count,.018,.982)),yy(y+clamp(v/count,.018,.982)),zz(z+clamp(w/count,.018,.982)))
  for(let e=0;e<3;e++)if((mask^(mask>>(1<<e)))&1){
   const q=delta[(e+1)%3],r=delta[(e+2)%3],a=ids[k-q],b=ids[k-q-r],c=ids[k-r]
   if(Math.min(a,b,c)<0)throw Error('Open cell')
   if(mask&1)t.push(id,a,b,id,b,c);else t.push(id,c,b,id,b,a)
  }
 }
 if(!p.length)throw Error('The outlines do not intersect. Draw a larger area.')
 return {positions:new Float32Array(p),indices:new (p.length/3>65535?Uint32Array:Uint16Array)(t)}
}
export function sculpt(c,masks){
 const {width:X,height:Y,depth:Z,seed,wear}=c,N=noise(seed)
 const [front,side,top]=masks.map(m=>m?density(m):null)
 const r=.055+c.soft*.23
 const stone=extract([X,Y,Z],[60,50,42],(x,y,z)=>{
  const a=2*x/X,b=2*y/Y-1,d=2*z/Z
  const warp=.019+.084*wear
  const f=N(3.2*a+1.24*d,3.8*b-.91*d),u=a+warp*f,v=b+warp*N(4*b+1.6*d,a*4+7),w=d+warp*N(3*d,5*b-a)
  const cut=front?front(u,v):Math.hypot(u,v*.92)-.87
  const B=side?side(-w,v):Math.abs(w)-.86+.25*v*v+.085*u*u
  const C=top?top(u,-w):Math.hypot(u*.75,w*.64)-.94
  const ridge=Math.abs(Math.sin(v*16+1.23*u+f))
  const relief=.36*N(11*v+a,6*u+3*d)+.18*N(23*u-7*d,23*b+6*d)+.16*N(19*d,9*v)
  return smax(smax(cut,B,r),C,r)+warp*relief+.034*(1-smooth(.02,.31,ridge))*(c.rock==='slate'?1.9:1)
 },true)
 // Fit entered dimensions without affine stretching of the material coordinates.
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity),p=stone.positions
 for(let i=0;i<p.length;i++){const j=i%3;lo[j]=Math.min(lo[j],p[i]);hi[j]=Math.max(hi[j],p[i])}
 for(let i=0;i<p.length;i++){const j=i%3;p[i]=((p[i]-lo[j])/(hi[j]-lo[j])-(j===1?0:.5))*[X,Y,Z][j]}
 return stone
}
export function escarpment(c,distant=false){
 const {width:X,height:Y,depth:Z,seed,wear}=c,N=noise(seed),basalt=c.rock==='basalt'
 const shelter=c.style==='shelter',ridgeWall=c.style==='arete',jungle=c.style==='gorge'
 const M=noise(seed+2901),slate=c.rock==='slate'
 const K=Math.min(X/23,Y/13.6,Z/10.3),taper=c.slope*.34
 const ridge=(x,y)=>Math.abs(x-Math.round(x))<y?1-Math.abs(x-Math.round(x))/y:0
 const span=(x)=>x-Math.floor(x)
 const bands=(x,w)=>Math.floor(x)+smooth(.5-w,.5+w,span(x))
 const veins=shelter?null:fractures(c,N,M,rng(seed+8775))
 function face(x,y){
  if(!shelter){
   const u=x/X,v=y/Y,a=u*23,b=v*13.6
   const {planes,outcrop}=veins
   const regional=.52*N(u*3.1,v*1.03)+.68*planes(u*4.86-v*.39,v*1.04)+.24*planes(a*.49,v*2.7)
   const toe=(1-smooth(.04,.31,v))*(.21+.53*M(u*4.47,2))
   const joint=a+1.23*N(a*.124,b*.071)+.042*M(a,b)
   const step=slate?1.06*smooth(-.21,.17,joint-1.42-.26*b):0
   const gully=jungle?1-smooth(.12,1.56,Math.abs(joint-.26*b+1.53)):0
   const edge=jungle?smooth(.09,.27,v)*(1-smooth(.44,.55,v+.08*u+.07*N(a*.18,4)))*(.63+.55*M(a*.35,4)):0
   const rock=outcrop(a,b+step)
   const lean=Z*(.106+(.081-taper)*v)
   const z=lean+K*(regional+toe+(ridgeWall?1.36:jungle?1.1:1)*rock-gully*1.76+edge)
   return clamp(z,-.41*Z,.475*Z)
  }
  const u=x/X,v=y/Y,a=x/K,b=y/K,arc=N(u*3.2,2)
  const relief=.074*N(a*.51,b*.74)+.058*M(a*1.41,b*1.59)+.033*N(a*4.4,b*5.83)
  const dip=slate?.395:basalt?.186:.134
  const fault=a+.181*b+.45*arc+.13*M(.64*a,b*.116)+.42
  const q=fault*(basalt?.229:.184)+.068*M(a*.11,3.8)
  const k=bands(q-.5,.022)
  const fold=(b+a*dip+.18*N(a*.39,0)+.16*M(a*.13,b*.32))*(slate?.88:.245)+.329*N(k,2.52)
  const j=bands(fold-.5,.047)
  const offset=a*.489-b*.056+arc*.39+.043*M(a*.42,b*.27)
  const main=ridge(q,.064),part=ridge(offset,.081)
  const deep=ridge(fault*.085-.216,.143)
  const projection=.893*N(k,2.87)+.493*M(k,j)+.58*(q-k-.42)*N(k,7.3)
  const fracture=1.19*main+.35*part+.988*deep+.3*ridge(offset*1.84+.25,.13)
  const ceiling=b+.154*a+.46*arc+.138*M(a*.137,b*.443)
  const cut=(smooth(5.41,5.673,ceiling)-.53)*(.91+.676*N(a*.229,7))
  const mass=Z*(.141+.057*arc+.04*N(u*8.6,2.1)+(.087-taper)*v)
  const b0=(b-.113*a+.138*arc)/.818
   const lamina=bands(b0-.5,.073)
   const soft=.249*(lamina-b0+.5)+.258*M(a*.13,lamina)-.221*ridge(b0,.138)
   const base=mass+K*(projection*.754-fracture*.332+relief+soft+cut*.4)
   const bed=v-.025*arc+.059*u+.007*N(a*.45,b*.37)
   const eave=smooth(.249,.363,bed)-smooth(.519,.578,bed)
   return base+Z*(.136*eave-.047*ridge(bed*4,.225))
  }
 const crest=x=>{
  const q=x/X
  if(shelter)return Y*(.774+.122*N(q*4.1,2)+.066*M(q*11.3,1)+.019*N(q*24,4)+.036*bands(q*4.7,.11))
  const shelf=veins.planes(q*4.7,2.4),high=.782+.119*N(q*4.87,4)+.118*shelf
  const lip=veins.read(q*23,high*13.6)
  return Y*clamp(high+.038*lip.heel-.087*lip.cleavage+.056*veins.planes(q*14,5.2)+.016*N(q*42,1)+(ridgeWall?.39*q:.137*q),.28,.97)
 }
 // The field only depends on XY. Cache exact grid points across all Z slices.
 const grid=distant?[32,22,12]:[139,86,56],W=grid[0]+5
 const cross=new Float64Array(W*(grid[1]+5)).fill(NaN),caps=new Float64Array(W).fill(NaN)
 const outer=extract([X,Y,Z],grid,(x,y,z,i,j)=>{
  const k=i+j*W
  const front=Number.isNaN(cross[k])?(cross[k]=face(x,y)):cross[k]
  const topEdge=Number.isNaN(caps[i])?(caps[i]=crest(x)):caps[i]
  const side=Math.abs(x)-X*.482+.115*K*N(y,z)+Math.max(0,z*.29)
  const top=y-topEdge-.21*N(x*.73,z*1.1)-.083*N(x*4,z*3)
  const base=Math.max(-.34-y,-Z*.46-z+.115*N(x*.54,y*.58))
  const shape=smax(smax(Math.max(base,side),top,.123*K),z-front,K*(.034+.093*c.soft))
  if(!shelter||shape>.04||y>.434*Y)return shape
  // The porous bed recedes into the mass below a harder sandstone ceiling.
  const dx=x/X-.073+.037*z/Z,dy=y/Y+.091*dx+.026*N(x*.6,z*.27)
  const lobe=1-Math.abs(dx/.24)**2.41-Math.abs(dy/.284)**3.62
  const sill=z+Z*(.232+.057*N(x*.27,y*.67))-.116*K*M(x*1.31,y*.834)
  const cave=Math.min(lobe*Y*.199,sill)+K*(.104*M(x*1.1,z*1.38)+.042*N(y*5,x*4))
  return smax(shape,cave,.104*K)
 },true)
 return {...outer,face,crest}
}
