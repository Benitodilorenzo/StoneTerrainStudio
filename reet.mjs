import * as T from 'three/webgpu'
import {noise,rng,clamp} from './reliefraum.mjs'
const up=new T.Vector3(0,1,0)
// A few continuous bundles carry the silhouette. No reed is a mesh.
// The narrow fringe, shadows in the cords and wet streaks use a shared scan.
export function reedFace(c,kit,seed,a,b,d,f){
 const W=a.distanceTo(b),hip=f.distanceTo(d)<.00001
 const mid=a.clone().lerp(b,.5),apex=f.clone().lerp(d,.5),D=mid.distanceTo(apex)
 const N=noise(seed+495),age=c.roofAge
 const normal=b.clone().sub(a).cross(apex.clone().sub(a)).normalize()
 if(normal.y<0)normal.negate()
 const ref=hip?c.rise+.86:D
 const depth=clamp(.17+.023*ref,.202,.43)
 // Vertical offsets at a hip are shared on both sides. A small roll at
 // the eave breaks the sun line. Keep the two verge seams closed.
 const pos=(u,t,lift,k=0)=>{
  const x=u*W,z=t*D,s=4*u*(1-u),fade=s*(1-t)
  const uneven=.045*N(1.38*x,.63*z)+age*(.058*N(x*2.35,.96*z)+.109*N(x*.63,z*.48))
  const weather=(.021*N(x*3.1,10)+age*.068*N(.63*x,2.83))*fade
  const p=a.clone().lerp(b,u).lerp(f.clone().lerp(d,u),t+weather/D*(k===0?0:1))
  const sag=age*(.106+.039*N(.82*x,z*.31))*s*Math.sin(t*Math.PI)
  const lip=Math.max(0,1-t*6)
  const offset=lift*depth+(uneven*fade-sag)*k+lip*s*(.009+.026*age)*N(x*3.65,7.3)*k
  return p.addScaledVector(up,offset)
 }
 const rows=[[-.078,-.24,0],[-.172,-.04,.42],[-.16,.52,.71],[-.104,.882,.95],
     [.036,1.078,1],[.215,1.063,1],[.53,1.05,1],[.855,1.064,1],[1,1.13,0]]
 // Bottom edge is cut obliquely to shed rain. End fibre UVs are deliberately
 // denser than the cap. Divide into sections so distant spans can simplify.
 // Match the lighting of both faces at their shared ring, including
 // across adjacent LOD panels. Use the same slope frame at a torn edge.
 const point=(u,i)=>{const [t,h,k]=rows[i];return pos(u,t<0?t/ref:t,h,k)}
 const across=b.clone().sub(a).normalize()
 const sign=across.clone().cross(apex.clone().sub(a)).dot(normal)<0?-1:1
 const shades=[.41,.626,.826,.918,.976,1,1,1,1]
 const ends=[.81,1,.97,.51,.04,0,0,0,0]
 const soft=(u,i,p)=>{
  const prev=i?point(u,i-1):p,next=i+1<rows.length?point(u,i+1):p
  const incline=p.clone().sub(prev).normalize().add(next.clone().sub(p).normalize())
  const du=.089/W
  const edge=point(Math.min(1,u+du),i).sub(point(Math.max(0,u-du),i))
  if(edge.lengthSq()<1e-8)edge.copy(across)
  return edge.cross(incline).normalize().multiplyScalar(sign)
 }
 const panels=Math.max(1,Math.ceil(W/3.05))
 const div=8
 for(let i=0;i<panels;i++){
  const rings=rows.map(([t,h,k],j)=>Array.from({length:div+1},(_,q)=>{
   const u=(i+q/div)/panels,v=t<0?t/ref:t,p=pos(u,v,h,k)
   const weather=age*4*u*(1-u)*N(7.4*W*u,1.8+j*.08)
   // The two transverse masks stay constant along a ring, so collapsing an
   // edge cannot change the albedo of the triangle next to it.
   const shade=shades[j],cutEnd=ends[j]
   // Give the angled cut a continuous band of short, broken straw ends.
   const fibre=t<0?[-2.21,-1.62,-.52,.47][j]*depth+.076*weather:D*t+depth
   return {p,s:W*(u-.5)*(hip?1-v:1),t:fibre,dir:soft(u,j,p),shade,cutEnd,flip:sign<0}
  }))
  // Horizontal rings of one panel must all collapse at the same time.
  // Their neighbouring panels only share two fixed endpoints per ring.
  const owner=rings[5][div/2].p
  for(let n=0;n<rings.length-1;n++)kit.reeds(rings[n],rings[n+1],n===0?.39:n<2?.59:n===2?.814:1,normal,owner)
  const low=[0,.5,1].map(t=>[i/panels,(i+1)/panels].map(u=>pos(u,t===0?-.078/D:t,-.24,0)))
  low[0]=[rings[0][0].p,rings[0][div].p]
  for(let n=0;n<2;n++)kit.board(low[n][0],low[n][1],low[n+1][1],low[n+1][0],W/panels,D*.5,true)
 }
 for(const u of [0,1]){
  const frame=a.clone().lerp(b,u),top=f.clone().lerp(d,u)
  if(hip){
   // Matching, shared ridges cover the miter at tapered hips.
   if(!u)kit.timber(frame.clone().addScaledVector(up,.031),top.clone().addScaledVector(up,.061),.196,.177)
   continue
  }
  const gutter=pos(u,-.108/D,-.2,0),tip=pos(u,1,-.2,0)
  for(let i=1;i<rows.length;i++){
    const [t,h]=rows[i-1],[v,l]=rows[i],q=t<0?t/D:t,r=v<0?v/D:v
    kit.board(pos(u,q,-.24),pos(u,r,-.24),pos(u,r,l),pos(u,q,h),Math.max(.05,D*(r-q)),depth*(l+.24))
   }
  kit.timber(gutter,tip,.11,.15)
  kit.timber(pos(u,-.106/D,.82,0),pos(u,1,1,0),.089,.115)
 }
 const bl=a.clone().addScaledVector(up,-.104),br=b.clone().addScaledVector(up,-.104)
 kit.timber(bl,br,.122,.153)
}
export function ridgeRoll(c,kit,a,b,across,climb){
 const depth=clamp(.17+.023*climb,.202,.43)
 const L=a.distanceTo(b),r=rng(c.seed+773),ax=b.clone().sub(a).normalize()
 const at=(u,dx,h)=>a.clone().lerp(b,u).addScaledVector(across,dx).addScaledVector(up,depth*1.08+h)
 const pos=(i,j)=>{
  const theta=i*Math.PI/6,x=j/16
  const sag=-.031*Math.sin(Math.PI*x)*c.roofAge
  const press=.019*Math.cos(1.66*j)-.014*Math.cos(j*.88)
  const band=age=>.173+age*press
  const co=Math.cos(theta),si=Math.sin(theta)
  const dir=across.clone().multiplyScalar(band(c.roofAge)*co+.616*si*co**3).addScaledVector(up,.266*si).normalize()
  return {p:at(x,.266*co,sag+band(c.roofAge)*si-.041-co**4*.154),s:x*L,t:i*.141,dir,shade:.735+.169*si}
 }
 const center=at(.5,0,0)
 for(let i=0;i<6;i++)kit.reeds(Array.from({length:17},(_,k)=>pos(i,k)),Array.from({length:17},(_,k)=>pos(i+1,k)),.84,up,center)
 for(const k of [0,16]){
  const mid=at(k/16,0,-.213)
  for(let i=0;i<6;i+=2)kit.board(pos(i,k).p,pos(i+1,k).p,pos(i+2,k).p,mid,.23,.26)
 }
 // Hazel spars cinch the ridge at uneven intervals.
 const n=Math.max(2,Math.ceil(L/.85))
 for(let j=0;j<n;j++){
  const u=(j+.37+.16*r())/n
  for(const sign of [-1,1]){
   const delta=.078*(r()-.5),foot=at(u,.345*sign,-.185),top=at(u-.04/L*sign,-sign*.087,.257+delta)
   const z=ax.clone().multiplyScalar(.021)
   // Exposed hazel crosses are extremely narrow. A slanted outer strip
   // and a return provide thickness against the sky even at grazing angles.
   const lip=across.clone().multiplyScalar(.029*sign)
   kit.board(foot.clone().sub(z),foot.clone().add(z),top.clone().add(z),top.clone().sub(z),.041,.46,true)
   kit.board(foot.clone().add(z),foot.clone().add(z).add(lip),top.clone().add(z).add(lip),top.clone().add(z),.028,.45,true)
  }
 }
}
