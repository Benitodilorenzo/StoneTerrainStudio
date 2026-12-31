import * as T from 'three/webgpu'
import {rng,clamp} from './reliefraum.mjs'
// Sills, studs, posts, tie-beams and braces share one setting-out per elevation.
// The occupied interval of each opening includes the reveal and lintel.
export function framework(plan,e,kit){
 const {spec:c}=plan,{timber,peg}=kit,[u,v]=e.unit,n=new T.Vector3(-v*e.out,0,u*e.out),D=c.thickness*.5
 const rand=rng(c.seed+e.index*851+143),rnd=(a,b)=>a+(b-a)*rand()
 const front=(s,h,d=0)=>new T.Vector3(e.a[0]+u*s,h,e.a[1]+v*s).addScaledVector(n,D+d)
 const a=e.left*e.out*D,b=e.length-e.right*e.out*D,H=Math.min(e.a[2],e.b[2])
 const foot=Math.min(.56,H*.25),head=H-.174
 const traces=e.traces=[]
 for(const x of [a,b])traces.push([x,foot,x,H,.109])
 for(const h of e.holes){
  const x=h.mid+e.length*.5
  if(!h.arch)traces.push([x-h.r-.175,h.cap+.038,x+h.r+.175,h.cap+.038,.082])
  if(h.sill&&!h.round)traces.push([x-h.r-.091,h.sill,x+h.r+.09,h.sill,.068])
 }
 const holes=e.holes.map(h=>({x:h.mid+e.length*.5,w:h.r,y0:h.sill,y1:h.cap+(h.arch?h.r:0)})).sort((a,b)=>a.x-b.x)
 const pier=new T.Vector3(u,0,v)
 const levels=[foot,...Array.from({length:Math.max(0,Math.floor((head-foot)/2.19)-1)},(_,i)=>foot+(i+1)*(head-foot)/Math.floor((head-foot)/2.19)),head]
 const leg=(x,y0,y1,w=.143)=>{if(y1-y0>.09)traces.push([x,y0,x,y1,w*.5]);if(y1-y0>.09)timber(front(x,y0,-.013),front(x,y1,-.013),w,.17,pier)}
 const bar=(x,y,x1,y1,w=.13,d=-.014)=>{
  if(Math.hypot(x1-x,y1-y)<.08)return
  traces.push([x,y,x1,y1,w*.5])
  const p=front(x,y,d),q=front(x1,y1,d)
  // Use the facade normal for the depth axis including on raking members.
  timber(p,q,.157,w,n)
 }
 const pin=(x,y,d=.083)=>peg(front(x,y,d),n,rnd(.013,.019))
 const spaces=(h,y1=h,pad=.11)=>{
  const intervals=[]
  let t=a
  for(const k of holes){
   if(k.y0>y1+pad||k.y1<h-pad)continue
   const x=k.x-k.w-pad,j=k.x+k.w+pad
   if(x-t>.172)intervals.push([t,x])
   t=Math.max(t,j)
  }
  if(t+.15<b)intervals.push([t,b])
  return intervals
 }
 const cap=head+.078
 for(const y of levels){
  for(const [x,z] of spaces(y,y,.09))bar(x-.043,y,z+.043,y,y===foot?.176:.171,.008)
 }
 for(let k=0;k<levels.length-1;k++){
  const y=levels[k]+.067,j=levels[k+1]-.071
  if(j-y<.22)continue
  for(const [start,stop] of spaces(y,j,.14)){
   const count=Math.max(1,Math.round((stop-start)/c.bay))
   let x=start
   for(let i=0;i<count;i++){
    const z=i===count-1?stop:start+(i+1+rnd(-.062,.062))*(stop-start)/count
    const l=z-x,w=rnd(.122,.171)
    if(i>0){leg(x,y-.04,j+.035,w);pin(x,y-.052,.094);pin(x,j+.055,.094)}
    if(l>.64&&j-y>.59){
     const x0=x+.064,x1=z-.064,y0=y+.014,y1=j-.018
     const tilt=x<e.length*.5
     if(c.brace==='cross'&&l>1.02){
      const crossY=(y+j)*.5
      bar(x0,y0,x1,y1,.124,-.01)
      bar(x0,y1,(x+z)*.5-.034,crossY+.059,.123,-.01)
      bar((x+z)*.5+.034,crossY-.059,x1,y0,.123,-.01)
      pin((x+z)*.5,crossY,.072)
     }else if(c.brace==='knee'&&l>.76){
      const t=y1-Math.min(.86,(j-y)*.51)
      bar(x0,t,x0+l*.397,y1,.117)
      bar(x1,t,x1-l*.397,y1,.117)
      bar(x0,t-.039,x1,t-.039,.108)
     }else if(i===0||i===count-1||rand()<.49){
      bar(x0,tilt?y1:y0,x1,tilt?y0:y1,.142,-.006)
     }else bar(x0,(y+j)*.52,x1,(y+j)*.52,.123)
    }
    x=z
   }
  }
  for(const hole of holes){
   if(hole.y0>=j||hole.y1<=y)continue
   for(const s of [-1,1]){
    const x=hole.x+s*(hole.w+.109)
    leg(x,y-.024,j+.03,.143)
    if(hole.y0>y+.12)pin(x,hole.y0,.076)
    if(hole.y1<j-.12)pin(x,hole.y1,.076)
   }
   if(hole.y0>y+.42){
    const cnt=Math.max(1,Math.floor(hole.w*2/.54))
    for(let i=1;i<=cnt;i++)leg(hole.x-hole.w+i*hole.w*2/(cnt+1),y-.041,hole.y0-.05,.108)
   }
  }
 }
 if(c.roof==='gable'&&(e.index===1||e.index===3)){
  const mid=e.length*.5
  const ridge=t=>H+c.rise*(1-Math.abs(t-mid)/mid)-.034
  for(const s of [-1,1])bar(mid,H+c.rise,mid+s*(mid+D),ridge(mid+s*(mid+D)),.161,.026)
  leg(mid,cap,H+c.rise-.05,.17)
  const count=Math.max(1,Math.round(e.length/3.37))
  for(let i=1;i<=count;i++)for(const s of [-1,1]){
   const x=mid+mid*s*i/(count+1)
   leg(x,cap,ridge(x))
   if(i===1)bar(mid+s*.041,cap+.037,x,ridge(x)-.086,.118)
  }
 }
}

// One compact contact map per building. All elevations are unrolled in metres.
// A 16 cm halo captures dust discolouration under overhanging joints.
export function plasterEdges(plan,H){
 const W=plan.perimeter,scale=Math.min(78,4032/W,960/H)
 const w=Math.ceil(W*scale),h=Math.ceil(H*scale),data=new Uint8Array(w*h)
 let arc=0
 for(const e of plan.edges){
  // Store in the same unrolled coordinate as the mitred exterior face.
  // Distances to actual timber stay in metres even on a short return.
  const r=e.out*plan.spec.thickness*.5,begin=e.left*r
  const toMetres=(e.length-(e.left+e.right)*r)/e.length
  const pixel=x=>(arc+clamp((x-begin)/toMetres,0,e.length))*w/W
  for(const [x,y,a,b,radius] of e.traces||[]){
   const left=clamp(Math.floor(pixel(Math.min(x,a)-radius-.16)),0,w-1)
   const right=clamp(Math.ceil(pixel(Math.max(x,a)+radius+.16)),0,w-1)
   const below=clamp(Math.floor((Math.min(y,b)-radius-.17)*h/H),0,h-1)
   const above=clamp(Math.ceil((Math.max(y,b)+radius+.1)*h/H),0,h-1)
   const dx=a-x,dy=b-y,den=Math.max(.00001,dx*dx+dy*dy)
   for(let j=below;j<=above;j++)for(let i=left;i<=right;i++){
    const u=((i+.5)*W/w-arc)*toMetres+begin-x,v=(j+.5)*H/h-y
    const t=clamp((u*dx+v*dy)/den),du=u-dx*t,dv=v-dy*t
    const d=Math.max(0,Math.sqrt(du*du+dv*dv)-radius)
    if(d>.16)continue
    const f=Math.exp(-d*(dv<-.03?17.9:30.3))
    data[j*w+i]=Math.max(data[j*w+i],Math.round(f*255))
   }
  }
  arc+=e.length
 }
 const tex=new T.DataTexture(data,w,h,T.RedFormat)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}

// Louver-free ledged shutters. Keep the outside of an open leaf away from
// the jamb, and splay it further when a neighbouring window limits its width.
export function shutters(c,e,kit){
 if(!c.shutters)return
 const rand=rng(c.seed+e.index*1209),[u,v]=e.unit,n=new T.Vector3(-v*e.out,0,u*e.out)
 const axis=new T.Vector3(u,0,v),D=c.thickness*.5
 for(const h of e.holes){
  const x=h.mid+e.length*.5
  if(h.round||h.arch||h.r<.23||h.sill<.38||h.cap-h.sill<.41)continue
  const head=h.cap-.049,foot=h.sill+.077
  for(const s of [-1,1]){
   const X=x+s*(h.r+.155),r=h.r-.026
   const hinge=new T.Vector3(e.a[0],0,e.a[1]).addScaledVector(axis,X).addScaledVector(n,D+.172)
   const gap=Math.min(s<0?X:e.length-X,...e.holes.filter(g=>s*(g.mid-h.mid)>0).map(g=>(Math.abs(g.mid-h.mid)-g.r-h.r)*.5-.182))
   const a=Math.max(.124+rand()**2*.743,Math.acos(clamp(gap/(r+.04),0,1)))
   const line=axis.clone().multiplyScalar(s*Math.cos(a)).addScaledVector(n,Math.sin(a))
   const side=n.clone().multiplyScalar(Math.cos(a)).addScaledVector(axis,-s*Math.sin(a))
   const at=(t,y,d=0)=>hinge.clone().addScaledVector(line,t).addScaledVector(side,d).addScaledVector(new T.Vector3(0,1,0),y)
   const count=Math.max(2,Math.round(r/.192))
   for(let j=0;j<count;j++){
    const t=(j+.5)*r/count
    kit.timber(at(t,foot+rand()*.007),at(t,head+rand()*.012),r/count-.002,.041,line)
   }
   for(const z of [.192,.804]){
    const y=foot+(head-foot)*z
    kit.timber(at(.007,y,.034),at(r-.008,y,.034),.043,.088,side)
    for(const t of [.043,r-.047])kit.peg(at(t,y,.063),side,.012)
    const p=new T.Vector3(e.a[0],y,e.a[1]).addScaledVector(axis,X).addScaledVector(n,D+.065)
    kit.timber(p,at(.027,y),.042,.059)
   }
  }
 }
}
