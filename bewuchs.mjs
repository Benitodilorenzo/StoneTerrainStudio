import * as T from 'three/webgpu'
import {clamp,smooth,noise,rng} from './reliefraum.mjs'
import {scan,attr} from './naturlicht.mjs'
import {piece} from './geolo/piece.js'
import {plough} from './schollen.mjs'
import {lithology} from './rock.mjs'
const tau=2*Math.PI
// A single leaf batch. A bent spine and broad veins catch light independently.
export function flora(seed){
 const random=rng(seed),p=[],idx=[],col=[],tone=new T.Color()
 function v(x,y,z,c,l){
  tone.set(c);col.push(l*tone.r,l*tone.g,l*tone.b);p.push(x,y,z)
 }
 function leaf(x,y,z,a,len,h,w,sag,c,brightness=1){
  const k=p.length/3,dx=Math.sin(a),dz=Math.cos(a),q=(random()-.5)*w*1.5
  const at=(t,b,lv,j=0)=>v(x+t*len*dx+dz*b*w,y+t*h+4*sag*t*(1-t)+b*q+j,z+t*len*dz-dx*b*w,c,lv*brightness)
  at(0,0,.33);at(.43,-1,.87);at(.53,0,1.18,.28*w);at(.44,1,.71);at(1,0,1)
  idx.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3)
 }
 function blade(x,y,z,w,h,dx,dz,c,b=1){
  const k=p.length/3,a=tau*random(),u=w*Math.cos(a),r=w*Math.sin(a)
  v(x-u,y,z-r,c,b*.36);v(x+u,y,z+r,c,b*.34);v(x+dx,y+h,z+dz,c,b*1.28)
  idx.push(k,k+1,k+2)
 }
 function plant(x,y,z,size,jungle=false){
  const a=tau*random(),count=jungle?11:6
  const c=jungle?[0x445424,0x2d4322,0x52732d,0x416124]:[0x5b6929,0x848834,0x78833d,0x485c1a]
  const tint=c[Math.floor(random()*4)]
  for(let i=0;i<count;i++){
   const h=size*(.35+.66*random()),dir=a+i*2.39
   leaf(x,y,z,dir,h,.06*h+size-h,h*(jungle?.119:.109),.29*h,tint,.67+random()*.66)
  }
 }
 function vine(x,y,z,d){
  const r=tau*random()
  for(let i=0;i<d;i+=.085){
   const u=x+Math.sin(4*i+r)*.068
   blade(u,y-i-.103,z,.014,.135,.021,0,0x4c5827)
   for(let j=0;j<2;j++)leaf(u,y-i,z,(j?1:-1)*(.5+random()),.058+.052*random(),-.115,.033,.036,random()<.4?0x799433:0x47632b)
  }
 }
 function fern(x,y,z,L){
  const phase=random()*tau
  for(let i=0;i<6;i++){
   const a=phase+i*2.39,dx=Math.sin(a),dz=Math.cos(a),s=L*(.5+.54*random()),v=L*(.21+.34*random())
   const color=[0x47611f,0x758624,0x3e551e,0x597127][i%4]
   const alt=t=>y+v*t+1.79*s*t*(1-t)
   for(let j=0;j<10;j++){
    const t=j/10,X=x+dx*t*s,Z=z+dz*t*s
    leaf(X,alt(t),Z,a,.118*s,alt(t+.118)-alt(t),.007,.001,0x83973b,.6)
    if(!j)continue
    for(const dir of [-1,1]){
     const w=s*(.17+.053*random())*(1-t*t)
     leaf(X,alt(t),Z,a+dir*(1.17-.23*t),w,w*(.5-t),.026*s*(1.17-t*.75),w*.142,color,.74+.33*t)
    }
   }
  }
 }
 function flower(x,y,z,h){
  const q=(random()-.5)*h*.59
  blade(x,y,z,.005,h,q,.02,0x789037)
  const c=random()>.16?0xfff5dd:0xf0b539
  for(let i=0;i<8;i++)leaf(x+q,y+h,z+.02,tau*i/8,.031,.009*random(),.008,.006,c)
  leaf(x+q-.008,y+h+.006,z+.016,1.2,.022,.005,.01,.004,0xf3b028)
 }
 function mesh(){
  if(!idx.length)return null
  const g=new T.BufferGeometry()
  g.setAttribute('position',attr(new Float32Array(p)));g.setAttribute('color',attr(new Float32Array(col)))
  g.setIndex(idx);g.computeVertexNormals()
  const m=new T.Mesh(g,new T.MeshStandardMaterial({roughness:.78,side:T.DoubleSide,vertexColors:true}))
  m.material.forceSinglePass=true
  return m
 }
 return {mesh,plant,blade,leaf,vine,flower,fern}
}
export function herbs(c,floor){
 const {width:X,depth:Z,seed,style}=c,r=rng(seed+104),N=noise(seed),f=flora(seed),meadow=style==='meadow',forest=['forest','leaves'].includes(style)
 const count=Math.floor(Math.min(24500,X*Z*(meadow?382:forest?124:15))*c.life),spot={}
 for(let a=0;a<count;a++){
  const x=X*(r()-.5),z=Z*(r()-.5),y=floor.sample(x,z,spot)-.006
  const vitality=clamp(.65+.4*N(x*1.72,z*1.72)+.37*N(x*4.8,z*3.1)-1.4*spot.wear)
  if(r()>vitality)continue
  if(meadow||forest&&r()<.32){
   const h=(.091+r()**2*.188)*vitality
   const c1=r()<.27?0xc1aa54:r()<.32?0x7b9326:0x748339
   for(let i=0;i<6;i++)f.blade(x+r()*.061,y,z+r()*.061,.004+r()*.009,h*(.35+r()*.73),.15*h+(r()-.5)*.117,(r()-.5)*.105,c1,.71+r()*.53)
   if(meadow&&r()<.025)f.flower(x,y,z,h+.126)
   if(r()<.031)f.plant(x,y,z,.105+.137*r(),forest)
  }else if(forest){
   const d=.036+r()*.083
   f.leaf(x,y+.017,z,r()*tau,d,.016,.233*d,.011,[0x714026,0x6a4623,0x875426,0x51412e][a%4])
   if(r()<.044)f.plant(x,y,z,.09+r()*.23,true)
  }else if(style==='field'){
   const {crest,strength}=plough(N,x,z)
   if(crest>.69&&strength>.27)f.plant(x,y,z,.07+r()*.09)
  }
  else if(['clay','earth'].includes(style)&&spot.wear<.059){
   const t=tau*r(),length=.034+r()*.052
   const near={}
   const end=floor.sample(x+length*Math.cos(t),z+length*Math.sin(t),near)
   if(near.wear<.093)f.leaf(x,y+.005,z,t,length,end-y+.002,.008,.003,r()<.5?0x48311f:0x5d4527)
  }
 }
 if(forest){
  for(let k=0;k<Math.min(49,X*Z*.73)*c.life;k++){
   const x=(r()<.5?1:-1)*X*(.12+.32*r()),z=Z*(r()-.5)*.81,y=floor.sample(x,z,spot)
   if(spot.wear<.24)f.fern(x,y-.012,z,.21+r()**2*.53)
  }
 }
 return f.mesh()
}
// Use the true triangle surface for crevice plants. A random position in
// the bounding box would leave vines hanging in thin air.
export function crevices(c,mesh){
 const r=rng(c.seed+55),f=flora(c.seed+62),g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal
 const coast=c.style==='coast',shade=['gorge','shelter'].includes(c.style),N=noise(c.seed+11)
 for(let i=0;i<Math.floor(Math.min(1302,p.count*(coast?.013:shade?.03:.014))*c.life);i++){
  const k=Math.floor(r()*p.count),x=p.getX(k),y=p.getY(k),z=p.getZ(k)
  if(y<(coast?1.5:.2)||n.getY(k)<.146||z<-c.depth*.12||N(x*.469+z*.26,y*.623)<-.28)continue
  if(n.getZ(k)>.31&&r()<(shade?.232:.046)&&!coast)f.vine(x,y,z+.04,Math.min(y,.433+2.529*r()))
  if(!coast&&r()<(shade?.49:.172))f.plant(x,y-.025,z,.128+r()*(shade?.81:.41),shade)
  else if(coast&&y>c.height*.57&&r()<.65)f.plant(x,y-.047,z,.19+r()*.74,true)
  else for(let j=0;j<7;j++)f.blade(x+r()*.11,y-.022,z+r()*.089,.013,.08+r()*.32,.15*(r()-.28),.19*(r()-.45),r()>.5?0x758931:0xa2a34b)
 }
 return f.mesh()
}
export function garden(c,shell){
 const holes=shell.holes
 const f=flora(c.seed),r=rng(c.seed+76),W=c.width,K=c.depth/2
 if(c.style==='ruin'){
  for(let i=0;i<W*8*c.life;i++){
   const x=(r()-.5)*W
   const [u,h,z]=shell.point(x,shell.raised(x),K)
   if(r()<.7)f.plant(u,h-.055,z-.07,.122+r()*.238,true)
   if(r()<.37)f.vine(u,h,z+.062,.13+r()**3*1.41)
  }
 }
 for(let i=0;i<W*261*c.life;i++){
  const x=(r()-.5)*(W+.72),z=K+.093+r()**2*.91
  if(holes.some(t=>!t.sill&&Math.abs(t.mid-x)<t.r+.18))continue
  if(c.style==='ruin'&&r()<.024){f.fern(x,-.018,z,.28+.46*r());continue}
  if(r()<.064)f.plant(x,-.018,z,.16+.39*r(),true)
  else for(let n=0;n<6;n++)f.blade(x,-.01,z,.009+r()*.009,.06+r()**2*.251,.21*(r()-.5),.17*(r()-.37),r()<.34?0x97a245:0x63782a)
  if(c.style!=='ruin'&&r()<.083)f.flower(x,-.01,z,.27+.33*r())
 }
 return f.mesh()
}
export function fragments(c,count,fn){
 const r=rng(c.seed+885),p=[],t=[],rock=lithology[c.rock]?.parent||c.rock
 for(let k=0;k<count;k++){
  const loc=fn(r,k);if(!loc)continue
  const [x,y,z,s]=loc,spec=piece({id:'scree',seed:c.seed+k,kind:['talus','slab','field','chip','boulder'][k%5],rock,size:[s,s*(.46+r()*.77),s*(.49+r()*.41)],segments:s>.75?16:8,weathering:c.wear,lod:s>.75?'mid':'far'})
  const start=p.length/3,A=r()*tau,tilt=(r()-.5)*1.46
  for(let i=0;i<spec.positions.length;i+=3){
   const a=spec.positions[i],b=spec.positions[i+1],d=spec.positions[i+2]
   const aa=a*Math.cos(tilt)-b*Math.sin(tilt)
   p.push(x+aa*Math.cos(A)-d*Math.sin(A),y+b*Math.cos(tilt)+a*Math.sin(tilt),z+aa*Math.sin(A)+d*Math.cos(A))
  }
  for(const a of spec.indices)t.push(a+start)
 }
 return {positions:new Float32Array(p),indices:new Uint32Array(t)}
}
export function litter(c,floor,bark){
 const r=rng(c.seed+1704),N=noise(c.seed+11),W=c.width,D=c.depth,p=[],uv=[],tri=[]
 function limb(x,z,dir,len,girth,twig){
  const n=Math.max(5,Math.ceil(len/.092)),m=twig?4:7
  const side=r()<.5?1:-1,start=p.length/3,origin=r()*8
  let l=0
  for(let i=0;i<=n;i++){
   const t=i/n
   dir+=.36*N(x*2.7,z*2.1)
   const dx=Math.cos(dir),dz=Math.sin(dir)
   if(i){x+=dx*len/n;z+=dz*len/n;l+=len/n}
   if(Math.abs(x)>W*.49||Math.abs(z)>D*.49)break
   const radius=girth*(1.025-t**1.5)*(1+.18*N(x*6,z*6))
   const y=floor.sample(x,z)+radius*(twig?.54:.19+.39*N(x,z))
   for(let j=0;j<=m;j++){
    const a=tau*j/m,u=Math.cos(a)*radius
    p.push(x-dz*u,y+radius*Math.sin(a),z+dx*u)
    uv.push(j/m*girth*3+.083,origin+l*.62)
    const k=start+i*(m+1)+j
    if(i&&j<m)tri.push(k-m-1,k,k+1,k-m-1,k+1,k-m)
   }
   if(!twig&&i>=5&&i%5===0&&i<n-2)branches.push([x,z,dir+side*(.4+r()*.73),len*(.14+.27*r()),radius*.5,true])
  }
 }
 const branches=[]
 for(let j=0;j<Math.ceil(c.life*7);j++){
  const sign=j%2?1:-1
  limb(sign*.48*W,D*(r()-.5)*.81,(sign>0?Math.PI:0)+r()-.5,W*(.18+r()*.25),.049+r()**2*.114,false)
 }
 for(const a of branches) limb(...a)
 for(let j=0;j<Math.min(89,W*D)*c.life;j++){
  const x=W*(.1+.36*r())*(r()<.5?1:-1)
  limb(x,D*(r()-.5)*.89,tau*r(),.15+.68*r()**2,.006+r()*.015,true)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',attr(new Float32Array(p)));g.setAttribute('uv',attr(new Float32Array(uv),2))
 g.setIndex(tri);g.computeVertexNormals()
 return new T.Mesh(g,new T.MeshStandardMaterial({map:bark,color:0x877059,roughness:.89,side:T.DoubleSide}))
}
