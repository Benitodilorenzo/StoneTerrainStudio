import * as T from 'three/webgpu'
import {vec2,vec3,attribute,texture,positionLocal,positionWorld,cameraPosition,mix,float,normalMap,uv} from 'three/tsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {rng,clamp} from './reliefraum.mjs'
import {stoneTrim} from './gewande.mjs'
import {sections,attachLOD} from './abschnitte.mjs'
import {carpentry,oak} from './eichenholz.mjs'
import {flora} from './bewuchs.mjs'
import {scan} from './naturlicht.mjs'
const tau=2*Math.PI,V=(x,y,z)=>new T.Vector3(x,y,z)
export function wellSpec(c){
 const old=c.style==='spring',random=rng(c.seed+691)
 const R=c.width*.5,H=c.height,lining=clamp(R*.279,.205,.368),D=R-lining
 const rows=Math.max(2,Math.round(H/(.77*c.block)))
 const r=(lo,hi)=>lo+(hi-lo)*random()
 const emit=piece=>{
  const count=Math.max(11,Math.round(tau*(R-lining*.48)/(c.block*1.024)))
  const y=(a,i)=>i*H/rows+(i?H/rows*(Math.sin(a*5+1.57*i)*.057+.058*Math.cos(a*2+i*.73)):0)-.027*(1-i/rows)
  const gap=r(.21,.98)
  for(let i=0;i<rows;i++){
   const cover=i===rows-1,phase=(i%2?.54:.01)+i*.079
   const steps=Array.from({length:count+1},(_,j)=>(phase+j+(j&&j<count?r(-.14,.14):0))*tau/count)
   for(let j=0;j<count;j++){
    const a=steps[j],b=steps[j+1],m=(a+b)*.5
    if(old&&cover&&Math.sin(m+.31)>.74&&Math.cos(3*m+gap)<.61)continue
    const front=R+r(-.018,.027)+(cover?.045:0),back=D+r(-.02,.016)-(cover?.018:0)
    const cap=(u,v,w)=>[w*Math.sin(u),v,w*Math.cos(u)]
    const da=y(a,i),db=y(b,i),h=(old?.031:.014)*(random()-.5)
    const face=z=>[
     cap(a-.006/R,da-.017,z+r(-.009,.008)),cap(b+.007/R,db-.017,z+r(-.01,.012)),
     cap(b+.006/R,y(b,i+1)+h,z+r(-.013,.018)),cap(a-.006/R,y(a,i+1)-h,z+r(-.014,.016))]
    piece(face(front),face(back),r(.84,1.31),cover?.677:.883,true)
   }
  }
  if(old)for(let k=0;k<8;k++){
   const a=.43+random()*1.41,d=R+random()*.642,r0=r(.076,.224),w=r0*r(.85,1.71)
   const x=d*Math.sin(a),z=d*Math.cos(a)
   const layer=y=>[[x-w,y,z-r0],[x+w,y,z-r0],[x+w,y+.01,z+r0],[x-w,y-.013,z+r0]]
   piece(layer(.084+random()*.19),layer(-.03),.86,1.17)
  }
 }
 return {R,H,D,rows,old,edges:[],emit,spec:{...c,kind:'well',trim:'stone',thickness:lining,bond:old?'river':'field'}}
}
const bronze=0x51412e,iron=0x343032,hemp=0xae8b56,wood=0x63442a
async function fittings(c){
 const [t,n,u]=await Promise.all([scan('rough_wood'),scan('rough_wood','nor_gl'),scan('rock_3','nor_gl')])
 const v=attribute('smith','vec3'),string=v.y,grain=v.x,oxide=v.z
 const near=positionWorld.sub(cameraPosition).length().smoothstep(.72,4.7).oneMinus()
 const p=uv(),y=p.y.mul(1.33).add(.167),x=p.x.mul(1.79).add(y.mul(.037))
 const a=vec2(x,y)
 const light=texture(t,a).rgb,pores=texture(n,a).xy.sub(.5)
 const rust=texture(t,a.mul(vec2(1.07,5.21))).rgb
 const patina=texture(u,a.mul(1.47)).xy.sub(.5)
 const marks=rust.r.smoothstep(.062,.214).mul(c.wear*.789)
 const base=attribute('color','vec3')
 const metal=mix(base.mul(patina.x.mul(.819).add(.67)),rust.mul(vec3(.58,.334,.199)),marks.mul(oxide))
 const beam=light.mul(vec3(.766,.591,.417)).mul(rust.r.add(.86))
 // The UV seam always joins at three complete rope lays. Angular frequency fades before it aliases.
 const lay=p.x.mul(18.849556).sub(p.y.mul(289.99)).add(patina.x.mul(.511))
 const ridges=lay.cos().mul(.5).add(.5),noise=pores.y.mul(2.07)
 const braid=lay.mul(4).add(p.y.mul(423.7)).sin()
 const shade=ridges.smoothstep(.0,.35).mul(.368).add(.525).add(noise.mul(.347)).add(braid.mul(near).mul(.104))
 const fibre=vec3(.397,.233,.092).mul(mix(float(.744),shade,near)).mul(light.r.mul(1.89).add(.59))
 const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
 mat.colorNode=mix(mix(metal,beam,grain),fibre,string)
 mat.metalnessNode=oxide.mul(marks.oneMinus()).mul(.722)
 mat.roughnessNode=float(.802).sub(oxide.mul(.317)).add(marks.mul(.209)).sub(c.wet*.146).clamp(.24,.962)
 const cord=vec2(1,-.82).mul(lay.sin().mul(.439).add(braid.mul(.115))).mul(near).add(pores.mul(.43))
 const detail=mix(mix(patina.mul(.692),pores.mul(1.61),grain),cord,string)
 mat.normalNode=normalMap(vec3(detail,1).normalize().mul(.5).add(.5))
 return mat
}
// Reconnect complete rings instead of collapsing isolated triangles across rope strands.
function hoop(g,ns,nt,steps,cap=false){
 const original=g.index.array
 g.userData.hoops=steps.map(([ds,dt])=>{
  const list=[],M=ns+1
  for(let t=0;t<nt;t+=dt)for(let s=0;s<ns;s+=ds){
   const b=Math.min(ns,s+ds),j=Math.min(nt,t+dt),A=t*M+s,B=j*M+s,C=j*M+b,D=t*M+b
   list.push(A,B,D,B,C,D)
  }
  if(cap)for(let k=0;k<2;k++){
   const off=ns*nt*6+k*ns*3
   for(let i=0;i<ns;i+=ds){
    const j=Math.min(ns-1,i+ds-1)*3+off,first=i*3+off
    list.push(original[k?j:first],original[k?first+1:j+1],original[first+2])
   }
  }
  return list
 })
 return g
}
function wheel(c,s,kit,detail){
 const {R,H,D}=s,r=rng(c.seed+941),post=R+.159,A=H+1.196,W=clamp(R*.187,.142,.206)
 const {timber:t,peg}=kit
 for(const sign of [-1,1]){
  const X=sign*post
  t(V(X,0,0),V(X,A+.26,0),W,W*1.21)
  t(V(X,.009,0),V(X,.358,0),W+.068,W*1.21+.068)
  t(V(X,A-.187,0),V(X,A+.173,0),W+.059,W*1.21+.049)
  t(V(X,A-.482,-W*.833),V(X-sign*.568,A+.248,-W*.833),W*.681,W*.573)
  peg(V(X,A-.44,-W*1.117),V(0,0,-1),.023)
  t(V(X-sign*.528,A+.245,-W*.72),V(X-sign*.528,A+.245,0),W*.665,.129)
  for(const z of [-1,1]){
   t(V(X,-.025,z*.629),V(X,H*.743,z*.084),.117,.137)
   peg(V(X+sign*(W*.5+.009),H*.691,z*.108),V(sign,0,0),.026)
  }
  for(const j of [.31,A-.177,A+.12]){
   detail(new T.BoxGeometry(W+.078,.039,W*1.21+.081).translate(X,j,0),iron)
  }
 }
 t(V(-post-.188,A+.25,0),V(post+.188,A+.25,0),.213,.162)
 const rod=(a,b,rad,color,segments=12,end=rad)=>{
  const d=b.clone().sub(a),L=d.length()
  const g=new T.CylinderGeometry(end,rad,L,segments,1)
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(color===hemp?1:tau*rad),uv.getY(i)*L)
  hoop(g,segments,1,[[1,1],[segments>=12?2:1,1],[Math.max(1,Math.floor(segments/5)),1],[Math.max(1,Math.floor(segments/4)),1]],true)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize())).translate(...a.clone().lerp(b,.5));detail(g,color)
 }
 rod(V(-post-.184,A,0),V(post+.261,A,0),.098,wood,18)
 for(const x of [-post+.206,-.319,.323,post-.206]){
  rod(V(x-.028,A,0),V(x+.028,A,0),.107,iron,18)
 }
 // The rope stays tangent to the barrel and terminates at the bail.
 const turns=14
 const line=(points,radius,steps,color,seg=7)=>{
  const curve=new T.CatmullRomCurve3(points);curve.arcLengthDivisions=steps*4
  const tube=new T.TubeGeometry(curve,steps,radius,seg,false),uv=tube.attributes.uv,L=curve.getLength()
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*(color===hemp?1:tau*radius),uv.getX(i)*L)
  hoop(tube,seg,steps,[[1,1],[2,1],[2,2],[2,steps>100?3:4]])
  detail(tube,color)
 }
 const wind=Array.from({length:turns*11+1},(_,i)=>{
  const t=i/(turns*11),a=t*tau*turns,R=.111+.0021*Math.sin(t*21)+.00074*Math.cos(4*a)
  return V(-.205+t*.364+Math.sin(7*t)*.0024,A-R*Math.sin(a),R*Math.cos(a))
 })
 line(wind,.0137,turns*16,hemp,8)
 const X=post+.23
 rod(V(X,A,.01),V(X,A-.308,.155),.038,bronze,8)
 rod(V(X-.037,A-.308,.155),V(X+.34,A-.308,.155),.045,wood)
 rod(V(X+.33,A-.308,.155),V(X+.378,A-.308,.155),.048,iron)
 const x=.159,z=.112,rad=Math.min(.181,D*.291),h=rad*1.95,b=H+.111,top=b+h
 rod(V(x,A,.112),V(x,top+rad,z),.014,hemp,7)
 for(let j=0;j<13;j++){
  const a=j*tau/13,u=Math.cos(a),v=Math.sin(a)
  t(V(x+u*rad*.82,b,z+v*rad*.82),V(x+u*rad,top+r()*.012,z+v*rad),.483*rad,.026,V(-v,0,u))
 }
 rod(V(x,b,z),V(x,b+.016,z),rad*.85,wood,13)
 for(const a of [.172,.79])detail(new T.TorusGeometry(rad*(.82+.18*a)+.017,.014,5,21).rotateX(Math.PI*.5).translate(x,b+a*h,z),iron)
 const bail=Array.from({length:15},(_,j)=>V(x+Math.cos(j*Math.PI/14)*(rad+.018),top-.027+(rad+.035)*Math.sin(j*Math.PI/14),z))
 line(bail,.012,16,iron)
 for(const side of [-1,1]){
  const X=x+side*(rad+.018)
  rod(V(X-side*.039,top-.027,z),V(X+side*.027,top-.027,z),.024,bronze,8)
 }
 for(const a of [.172,.79])for(let i=0;i<8;i++){
  const phi=i*tau/8,R=rad*(.82+.18*a)+.026
  detail(new T.IcosahedronGeometry(.0093,0).translate(x+Math.sin(phi)*R,b+a*h,z+Math.cos(phi)*R),bronze)
 }
 const knot=Array.from({length:59},(_,j)=>{
  const a=j/58*4*tau
  return V(x+Math.cos(a)*.021,top+rad+.031+j*.00073,z+Math.sin(a)*.021)
 })
 line(knot,.0062,44,hemp)
 line([V(x,top+rad+.038,z),V(x,top+rad-.022,z+.027),V(x-.014,top+rad-.032,z),V(x-.023,top+rad+.014,z-.021),V(x-.011,top+rad+.08,z-.013)],.013,22,hemp)
}
export async function well(c,info,add,base){
 const s=wellSpec(c),{R,H,D,old,rows}=s
 const trim=await stoneTrim(s,add),list=[],parts=[]
 let offset=0
 trim.mesh.name='Well rim'
 const detail=(g,color)=>{
  const values=new Float32Array(g.attributes.position.count*3),C=new T.Color(color)
  for(let i=0;i<values.length;i+=3)C.toArray(values,i)
  const kind=new Float32Array(values.length)
  for(let i=0;i<kind.length;i+=3){kind[i]=+(color===wood);kind[i+1]=+(color===hemp);kind[i+2]=+(color===bronze||color===iron)}
  g.setAttribute('smith',new T.BufferAttribute(kind,3));g.setAttribute('color',new T.BufferAttribute(values,3))
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  const ids=Array.from(g.index.array),Q=g.userData.hoops
  g.computeBoundingBox()
  const tiny=g.type==='IcosahedronGeometry'
  const levels=Q||[ids,ids,tiny?[]:ids,tiny?[]:ids]
  parts.push({center:g.boundingBox.getCenter(new T.Vector3()).toArray(),levels:levels.map(set=>set.map(id=>id+offset))})
  offset+=g.attributes.position.count;list.push(g)
 }
 const mortar=H*(old?1-1/rows:1)-.087
 const path=[[D+.048,-.039],[D+.048,mortar],[R-.098,mortar],[R-.098,-.039]].map(q=>new T.Vector2(...q))
 detail(new T.LatheGeometry(path,38),0x26221b)
 let members
 if(!old){
  const kit=carpentry(c);wheel(c,s,kit,detail)
  members=await sections(add(new T.Mesh(kit.finish(),await oak(c)),'Oak winch',true),{size:1.11,limits:[1.46,2.77,6.2,17]})
 }
 const hardware=mergeGeometries(list)
 if(!old)hardware.userData.fixedSets=parts
 for(const g of list)g.dispose()
 const pieces=add(new T.Mesh(hardware,old?new T.MeshStandardMaterial({vertexColors:true,roughness:.952,side:T.DoubleSide}):await fittings(c)),'Rope and hardware',true)
 const metal=await sections(pieces,{axis:'xyz',size:1.47,limits:[1.53,3.14,6.9,18],proxy:old?121:0,ratios:[1,.62,.309,.185]})
 const water=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
 const glint=texture(await scan('rock_3','nor_gl'),uv().mul(.533)).xy.sub(.5)
 const radius=positionLocal.xz.length().div(D),flow=positionLocal.xz.sub(vec2(.159,.112))
 const ring=flow.length().mul(61.32).add(glint.x.mul(2.6)).sin().mul(flow.length().smoothstep(.081,.496).oneMinus())
 const waves=flow.div(flow.length().max(.02)).mul(ring).mul(.0081)
 water.normalNode=normalMap(vec3(glint.mul(.054).add(waves),1).normalize().mul(.5).add(.5))
 water.colorNode=vec3(.022,.046,.039).mul(radius.smoothstep(.19,1).mul(-.66).add(.849))
 water.roughnessNode=float(.121);water.metalness=.22
 const pool=add(new T.Mesh(new T.CircleGeometry(D+.061,57).rotateX(-Math.PI*.5).translate(0,H*c.depth,0),water),'Water level',true)
 pool.castShadow=false
 if(base)await base('earth',R*9.1,R*9.1,-.005,.047)
 const f=flora(c.seed+38),rand=rng(c.seed+54)
 for(let i=0;i<440*c.life;i++){
  const a=rand()*tau,d=R+.026+.44*rand()**3,x=Math.sin(a)*d,z=Math.cos(a)*d
  if(!old&&Math.abs(a-.47)<.82)continue
  if(rand()<.09)f.plant(x,-.018,z,.079+.246*rand())
  if(i%34===0)f.flower(x,-.02,z,.234+rand()*.19)
  if(old&&i%61===3)f.fern(x,-.012,z,.367+rand()*.29)
  for(let j=0;j<8;j++)f.blade(x+rand()*.093,-.012,z+rand()*.062,.005,.071+rand()*.134,.081*(rand()-.41),.047,0x768236)
 }
 const growth=add(f.mesh(),'Well border')
 attachLOD(info,[trim,members,metal],[[growth,15]])
 const top=H+(old?.1:1.67)
 info.target=[0,top*.459,0];info.eye=[.55,old?.68:.34,1]
 info.scale=Math.max(top*1.208,R*2.83);info.subtitle=rows+' courses · '+(2*D).toFixed(2)+' m clear span'
}
