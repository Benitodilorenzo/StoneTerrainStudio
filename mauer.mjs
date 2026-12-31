import {clamp,smooth,mix,noise,rng} from './reliefraum.mjs'
import {fractureField,carve,reveals} from './abbruch.mjs'
// A single folded shell: two elevations, continuous cap, bottom and returns.
// Openings remove surface area and receive real intrados, jambs and sills.
export function wall(c){
 const {width:X,height:H,depth:Z,seed,style,bend,wear}=c
 const random=rng(seed),N=noise(seed),W=X*.5
 const positions=[],indices=[],uv=[],kind=[]
 const ledge=x=>H+.047*wear*N(x*4.8,1)+.09*wear*N(x*1.36,0)+(style==='ruin'?H*(.077*N(2.23*x,4)-.55*smooth(.17,.61,x/X+.31)*(.89+.25*N(x*1.13,0))):0)
 const raised=x=>c.edge?.top?c.edge.top(x+W):c.edge?mix(c.edge.a[2],c.edge.b[2],x/X+.5):Math.max(ledge(x),style==='ruin'?H*(.4+.22*(1-smooth(.11,.29,x/X))+.18*(1-smooth(-.151,-.07,x/X))):.893*H)
 const point=(x,y,r)=>{
  if(c.edge){
   const {unit:[u,v],a,left,right}=c.edge
   const t=x+W
   const off=left*r*(1-smooth(0,Math.abs(left)*Z*.73+.19,t))-right*r*(1-smooth(0,Math.abs(right)*Z*.73+.19,X-t))
   return [a[0]+u*(t+off)-v*r,y,a[1]+v*(t+off)+u*r]
  }
  const a=bend*x/X,R=X/(bend||1)
  const v=r+wear*(.021*N(x*2.7,1)+.022*N(x*.71,3)*y/H)
  return bend?[Math.sin(a)*(R+v),y,(Math.cos(a)-1)*R+Math.cos(a)*v]:[x,y,v]
 }
 const quad=(a,b,d,e,coords,edge=0)=>{
  const k=positions.length/3
  positions.push(...a,...b,...d,...e);indices.push(k,k+1,k+2,k,k+2,k+3);uv.push(...coords)
  kind.push(edge,edge,edge,edge)
 }
 const holes=[]
 if(c.edge)holes.push(...c.edge.holes)
 else if(style==='house'||style==='gate'){
  const arch=style==='gate',w=Math.min(X*(arch?.43:.19),H*(arch?.78:.38)),r=w*.5,mid=arch?0:-.155*X
  holes.push({mid,r,sill:0,cap:arch?H*.81-r:H*.701,arch})
  if(!arch)holes.push({mid:X*.26,r:Math.min(.081*X,.137*H),sill:.385*H,cap:.638*H,arch:false})
 }
 if(!c.edge&&style==='ruin'){
  const r=Math.min(H*.133,X*.083)
  holes.push({mid:-X*.24,r,sill:.616*H-r,cap:.616*H,arch:true,round:true})
  holes.push({mid:.064*X,r:r*.74,sill:H*.205,cap:.42*H,arch:true})
 }
 const cols=[-W,W]
 for(const h of holes)cols.push(h.mid-h.r,h.mid+h.r)
 cols.sort((a,b)=>a-b)
 const K=Z/2
 // The angle parameter varies along the wall. Both faces share the same returns.
 const jamb=(x,low,hi,s)=>{
  const a=point(x,low,K*s),b=point(x,low,-K*s),d=point(x,hi,-K*s),e=point(x,hi,K*s)
  quad(a,b,d,e,[0,low,Z,low,Z,hi,0,hi],1)
 }
 const damage=c.edge&&c.rack?fractureField(c.rack.spec)?.wall(c.edge):null
 let previous=[]
 const rims=[]
 const reveal=(x,from,to)=>reveals(from,to,(a,b,side)=>{jamb(x,a,b,side);rims.push([x,a,b])})
 if(!damage){
  jamb(-W,0,raised(-W),-1);jamb(W,0,raised(W),1)
  for(const h of holes){if(h.round)continue;jamb(h.mid-h.r,h.sill,h.cap,1);jamb(h.mid+h.r,h.sill,h.cap,-1)}
 }
 for(let j=1;j<cols.length;j++){
  const l=cols[j-1],r=cols[j],m=(l+r)/2,h=holes.find(t=>Math.abs(t.mid-m)<t.r)
  const cap=x=>h?h.cap+(h.arch?Math.sqrt(Math.max(0,h.r*h.r-(x-h.mid)**2)):0):0
  const n=h?.arch?20:Math.max(1,Math.ceil((r-l)/(style==='ruin'||c.edge?.profile?.length>3?.158:.54)))
  const ticks=Array.from({length:n+1},(_,i)=>mix(l,r,h?.arch?.5-.5*Math.cos(Math.PI*i/n):i/n))
  if(c.edge?.knots){
   for(const t of c.edge.knots){
    const x=t-W
    if(x<l+.008||x>r-.008||ticks.some(a=>Math.abs(a-x)<.008))continue
    ticks.push(x)
   }
   ticks.sort((a,b)=>a-b)
  }
  if(damage){
   for(const v of damage.knots){
    const t=v-W
    if(t>l+.018&&t<r-.018&&!ticks.some(q=>Math.abs(q-t)<.018))ticks.push(t)
   }
   ticks.sort((a,b)=>a-b)
  }
  for(let i=0;i<ticks.length-1;i++){
   const x=ticks[i],y=ticks[i+1]
   const span=(A,B,D,E)=>{
    const p=point(x,A,K),q=point(y,B,K),s=point(y,D,K),v=point(x,E,K)
    const p2=point(x,A,-K),q2=point(y,B,-K),s2=point(y,D,-K),v2=point(x,E,-K)
    quad(p,q,s,v,[x,A,y,B,y,D,x,E])
    quad(q2,p2,v2,s2,[y,B,x,A,x,E,y,D])
    quad(v,s,s2,v2,[x,0,y,0,y,Z,x,Z],1)
    quad(q,p,p2,q2,[y,0,x,0,x,Z,y,Z],1)
   }
   let bands=[[cap(x),cap(y),raised(y),raised(x)]]
   if(h?.sill)bands.push([0,0,h.round?2*h.cap-cap(y):h.sill,h.round?2*h.cap-cap(x):h.sill])
   if(damage){
    bands=carve(bands,damage.slots(W+.5*(x+y)))
    reveal(x,previous,bands.map(([a,,,b])=>[a,b]))
    previous=bands.map(([,a,b])=>[a,b])
   }
   for(const band of bands)span(...band)
  }
 }
 if(damage)reveal(W,previous,[])
 return {rims,positions:new Float32Array(positions),indices:new (positions.length>196605?Uint32Array:Uint16Array)(indices),uv:new Float32Array(uv),edge:new Float32Array(kind),holes,raised,point}
}
// Field of dressed stone. Irregular rows, staggered joints, individually
// worn arrises and arch voussoirs are rasterized ONCE per wall family.
export function masonry(c,holes){
 const {width:X,height:H,seed,block,wear,style}=c, rnd=rng(seed),N=noise(seed^7711)
 const irregular=['rubble','ruin','house'].includes(style)&&!['slabs','courses'].includes(c.bond),slate=style==='dry'||c.bond==='slabs'
 const pitch=block*(slate?.49:1),R=Math.max(3,Math.round(H/pitch)),step=H/R
 const rows=[]
 for(let j=0;j<R;j++){
  let a=-X/2-.14,b;const slabs=[]
  while(a<X/2+.18){
   b=a+block*(.71+1.67*rnd())*(slate?1.39:1)
   slabs.push({a,b,k:rnd(),bevel:rnd()});a=b
  }
  rows.push(slabs)
 }
 const w=clamp(Math.round(X*182),384,2048),h=clamp(Math.round(H*182),256,1024)
 const field=new Uint8Array(4*w*h),height=new Float32Array(w*h),normal=new Uint8Array(w*h*4)
 const wild=style==='ruin'||c.bond==='field',cottage=style==='house'&&!wild
 const pebbles=Array.from({length:(R+4)*(Math.ceil(X/step)+4)},()=>[rnd()-.5,rnd()-.5,rnd()])
 const stride=Math.ceil(X/step)+4
 const gain=(irregular?(cottage?.243:.33):slate?.091:.051)*(.48+wear)
 for(let j=0;j<h;j++){
  let last=0,col=0
  for(let i=0;i<w;i++){
   const x=X*((i+.5)/w-.5),y=H*(j+.5)/h,k=j*w+i
   const warp=N(4*x,4*y),g=N(32*x,32*y),dust=rnd()
   const chip=N(x*12.7+y*6.37,y*14.14-x*4)
   const fission=N(x*54+7*y,48*y-15*x)
   const v=y+step*gain*(N(1.33*x,y*.86)+.31*warp+.051*g+.104*chip)+wear*.005*N(61*x,61*y)
   const u=x+step*gain*(N(x*1.97,y*2.04)+.22*warp+.048*g+.119*chip)
   const row=clamp(Math.floor(v/step),0,R-1),stones=rows[row]
   if(row!==last){last=row;col=0}
   while(col<stones.length-1&&u>stones[col].b)col++
   while(col>0&&u<stones[col].a)col--
   const s=stones[col]
   const dx=Math.abs(u-(s.a+s.b)/2)-(s.b-s.a)/2,dy=Math.abs(v-(row+.5)*step)-step/2
   const rad=step*(irregular?.158+.225*s.bevel:.05+.095*s.bevel)
   let distance=rad-Math.hypot(Math.max(0,dx+rad),Math.max(0,dy+rad))-Math.min(0,Math.max(dx+rad,dy+rad))
   let id=s.k
   if(wild){
    // Jittered cells form a random rubble core around the dressed openings.
    const a=clamp((u+X/2)/(step*(c.bond==='field'?1.26:1))+1.5,1,stride-2.001),b=clamp(v/step+1.5,1,R+1.999)
    const U=Math.floor(a),V=Math.floor(b)
    let near=8,next=9
    for(let n=V-1;n<=V+1;n++)for(let m=U-1;m<=U+1;m++){
     const [j1,j2,key]=pebbles[n*stride+m]
     const q=((a-m-.5-j1*.93)*.89)**2+((b-n-.5-j2*.87)*1.045)**2
     if(q<near){next=near;near=q;id=key}else if(q<next)next=q
    }
    distance=(Math.sqrt(next)-Math.sqrt(near))*.5*step
   }
   for(const t of holes){
    const rel=x-t.mid,rim=Math.min(.29,t.r*.49)
    const above=t.round?Math.abs(y-t.cap):y-t.cap
    let d=-1,split=0,pos=0
    if(style==='house')continue
    if(above>0&&t.arch){
     d=Math.hypot(rel,above)-t.r
     const count=Math.floor(t.r*8)*2+5
     pos=Math.atan2(above,rel)*count/Math.PI
     split=Math.abs(Math.sin(pos*Math.PI))*.11
    }else if(above>0&&Math.abs(rel)<t.r+rim){d=above;pos=0;split=.5}
    else if(y>t.sill&&above<=0){d=Math.abs(rel)-t.r;pos=y/.34;split=Math.abs(Math.sin(pos*Math.PI))*.11}
    else if(t.sill&&y<t.sill&&Math.abs(rel)<t.r+rim){d=t.sill-y;pos=0;split=.5}
    if(d>=0&&d<=rim){distance=Math.min(split,rim-d,d+.015);id=.58+.27*Math.sin(16*Math.floor(pos))}
    else if(d>rim)distance=Math.min(distance,d-rim)
   }
   // Stone chinking in the large pockets where rounded corners meet.
   if(cottage&&distance<-.013){
    const patch=Math.hypot((Math.abs(dx)-.042)/.063,(Math.abs(dy)-.029)/.041)
    const pebble=.038*(1-patch)+.008*g
    if(pebble>distance){distance=pebble+.006;id=.66+.25*g}
   }
   const chipDepth=Math.max(0,chip*.63+g*.32+.35*fission-.22)
   const q=distance-(wild?.0035:irregular?.006:.0058)+wear*(.011*g+.0055*fission-.044*chipDepth+.0022*(dust-.5))
   const fill=smooth(-.004,.0035,q)
   const arris=smooth(-.003,irregular?step*(wild?.24:.144+.115*s.bevel):.023,q)
   const face=Math.min(1,Math.max(0,(q+.01)/step))
   const bulk=.37*arris+.63*Math.sqrt(arris)
   const plane=wild?1+.13*(id-.5):1+clamp((u-(s.a+s.b)/2)*.81*(s.bevel-.51)+(v-(row+.5)*step)*.47*(s.k-.47),-.19,.18)
   const cut=Math.abs(chip+.46*g)*.006*wear
   const stains=N(x*1.45,y*1.72)
   field.set([fill*255,id*255,clamp(.65+.23*warp+.24*stains+.092*g+.108*chip)*255,clamp(.65*arris+.16*fill+.15*face+.04+.135*chip)*255],k*4)
   height[k]=(irregular?Math.min(.46,step)*(.121+.084*id):.02+.026*id)*(.18*fill+.82*bulk)*plane+.011*warp+.0037*g+.001*dust+.009*chip-cut
  }
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=j*w+i
  const u=(height[k+(i>0?-1:0)]-height[k+(i<w-1?1:0)])*w/(2*X)
  const v=(height[k-(j>0?w:0)]-height[k+(j<h-1?w:0)])*h/(2*H)
  const l=127/Math.hypot(u,v,1)
  // Store local horizon occlusion and height in the normal map's spare channels.
  const du=Math.max(1,Math.round(w*.041/X)),dv=Math.max(1,Math.round(h*.041/H))
  const peak=Math.max(height[k+Math.min(du,w-1-i)],height[k-Math.min(du,i)],height[k+w*Math.min(dv,h-1-j)],height[k-w*Math.min(dv,j)])
  normal.set([128+l*u,128+l*v,255*clamp(1-10.8*(peak-height[k]),.28,1),255*clamp((height[k]+.025)*6.66)],k*4)
 }
 return {w,h,field,normal,height,stones:rows.reduce((n,r)=>n+r.length,0)}
}

// The near mesh is a refinement of the same continuous skin. Edge fade
// shares all opening boundaries with the low budget representation.
// One linear chart per face, including the mitred parts. Every geometric
// simplification now interpolates the same horizontal distance, even when
// the two faces of a corner have different lengths.
export function faceAbscissa(c,x,z){
 const e=c.edge,X=e.length,dx=x-e.a[0],dz=z-e.a[1]
 const axis=dx*e.unit[0]+dz*e.unit[1]
 if(!c.continuous)return axis-X*.5
 const r=(dz*e.unit[0]-dx*e.unit[1]>0?1:-1)*c.depth*.5
 return (axis-e.left*r)*X/(X-(e.left+e.right)*r)-X*.5
}
export function refine(c,base,mat){
 const {w,h,height}=mat,X=c.width,H=c.height
 const pos=[],uv=[],kind=[],index=[],anchor=[]
 const dp=Math.max(c.edge?.061:.038,Math.sqrt(X*H/(c.budget||6100)))
 const mx=c.tileW||X,my=c.tileH||H
 const vertices=new Map()
 const level=H/Math.max(1,Math.ceil(H/dp))
 const stops=base.holes.flatMap(t=>[t.sill,t.cap]).filter(y=>y>0)
 for(let k=0;k<base.edge.length;k+=4){
  const edge=base.edge[k],P=base.positions.subarray(k*3,k*3+12),U=base.uv.subarray(k*2,k*2+8)
  const span=Math.abs(U[2]-U[0]),nu=edge?1:Math.max(1,Math.ceil(span/dp)),sign=Math.sign(U[2]-U[0])
  if(edge){
   const a=pos.length/3
   pos.push(...P);anchor.push(...P);uv.push(...U);kind.push(1,1,1,1);index.push(a,a+1,a+2,a,a+2,a+3)
   continue
  }
  // Common vertical samples and welded boundaries. Connect columns of
  // unequal length at arches by following the next lowest sample.
  let prev
  for(let i=0;i<=nu;i++){
   const t=i/nu,x=mix(U[0],U[2],t),low=mix(U[1],U[3],t),high=mix(U[7],U[5],t)
   const ys=[low,high,...stops.filter(y=>y>low+.0001&&y<high-.0001)]
   for(let j=Math.ceil((low+.0001)/level);j*level<high-.0001;j++)ys.push(j*level)
   ys.sort((a,b)=>a-b)
   const col=[]
   for(const y of ys){
    if(col.length&&y-col.at(-1).y<.00001)continue
    const key=sign+'_'+Math.round(x*1e5)+'_'+Math.round(y*1e5)
    let id=vertices.get(key)
    if(id===undefined){
     const f=(y-low)/Math.max(.0000001,high-low),p=[]
     for(let j=0;j<3;j++)p.push(mix(mix(P[j],P[j+3],t),mix(P[j+9],P[j+6],t),f))
     const sx=c.edge?faceAbscissa(c,p[0],p[2]):x
     const fx=(sx+(c.offset||0))/mx+.5,fy=y/my
     const sample=mat.sample?mat.sample(sx+(c.offset||0),y):height[clamp(Math.floor((fx-Math.floor(fx))*w),0,w-1)+w*clamp(Math.floor(fy*h),0,h-1)]
     let dist=Math.min(X/2-Math.abs(x),high-y,y-low)
     for(const z of base.holes){
      if(z.round||z.arch&&y>z.cap)dist=Math.min(dist,Math.hypot(x-z.mid,y-z.cap)-z.r)
      else dist=Math.min(dist,Math.max(Math.abs(x-z.mid)-z.r,z.sill-y,y-z.cap))
     }
     if(base.rims?.length)for(const [cut,lo,hi] of base.rims){
      if(Math.abs(x-cut)<.084&&y>=lo-.09&&y<=hi+.09)dist=Math.min(dist,Math.abs(x-cut))
     }
     anchor.push(...p)
     // The corner return and jamb are laid over a recessed mortar bed.
     // Use actual metres from the mitre, not the unextended drawing line.
     // This prevents projecting scan peaks from cutting through the quoins.
     let seat=1
     if(c.edge&&sample>0){
      const R=c.depth*.5*sign,e=c.edge
      const zone=Math.max(.56,Math.min(1.06,c.depth*1.35))
      const along=(p[0]-e.a[0])*e.unit[0]+(p[2]-e.a[1])*e.unit[1]
      if(e.left*sign<(c.continuous?-.48:-.13))seat*=smooth(zone*.74,zone*1.21,along-e.left*R)
      if(e.right*sign<(c.continuous?-.48:-.13))seat*=smooth(zone*.74,zone*1.21,X-e.right*R-along)
     }
     if(base.holes.length&&sample>0)seat*=.12+.88*smooth(.163,.341,dist)
     const a=sample*sign*smooth(0,.068,dist)*seat
     if(c.edge){p[0]-=a*c.edge.unit[1];p[2]+=a*c.edge.unit[0]}
     else {p[0]+=a*Math.sin(x*c.bend/X);p[2]+=a*Math.cos(x*c.bend/X)}
     id=pos.length/3;vertices.set(key,id);pos.push(...p);kind.push(0);uv.push(sx,y)
    }
    col.push({y,id})
   }
   if(prev){
    let a=0,b=0
    while(a+1<prev.length||b+1<col.length){
     const p=prev[a],q=col[b]
     if(b+1===col.length||a+1<prev.length&&prev[a+1].y<col[b+1].y)index.push(p.id,q.id,prev[++a].id)
     else index.push(p.id,q.id,col[++b].id)
    }
   }
   prev=col
  }
 }
 return {positions:new Float32Array(pos),anchor:new Float32Array(anchor),indices:new (pos.length>196605?Uint32Array:Uint16Array)(index),uv:new Float32Array(uv),edge:new Float32Array(kind)}
}
