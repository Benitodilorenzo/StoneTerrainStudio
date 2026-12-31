// Engine-independent geometry, metres, +Y up, anchored on the lowest point.
// Keeps the same joint planes as the Life version of GeoloJS.
import {newRocks,facets} from './sorten.mjs'
import {organize} from './levels.mjs'
import {piece} from './geolo/piece.js'
import {createRockNoise} from './geolo/landscaping-field.js'
export const lithology={
 granite:{map:'rock_boulder_cracked',tile:1.55,bed:.03,tint:[.91,1,1.02]},
 gohrisch:{map:'rock_face',tile:1.78,bed:1,tint:[1,.92,.78]},
 limestone:{map:'rock_3',tile:1.28,bed:.34,tint:[.96,.98,.98]},
 sandstone:{map:'rock_pitted_mossy',tile:1.44,bed:.75,tint:[1,.93,.8]},...newRocks
}
export const defaults={rock:'granite',kind:'field',seed:318,width:2.45,height:1.48,depth:1.78,wear:.39,moss:.66,wet:.28}
function random(seed){
 let x=seed|0
 return ()=>{x=x+0x6d2b79f5|0;let t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}
}
const clamp=v=>Math.min(1,Math.max(0,v))
function smooth(a,b,n){const t=clamp((n-a)/(b-a));return t*t*(3-2*t)}
// Counts include a reserve for the last, optional moss shoots.
// A flat slab reaching 4 m is still a standard rock.
export const largeRock=cfg=>Math.max(cfg.width,cfg.depth,cfg.height)>=5
export const triangleLimit=cfg=>largeRock(cfg)?50000:30000
export const segmentsFor=(cfg,compact=false)=>compact?32:largeRock(cfg)?64:48
// Smooth only the displacement along each original ray. This removes
// spikes on a one-sample shelf without welding separate beds together or
// translating a crease sideways. Must run before bounding and anchoring.
function relaxRidges(p,indices,base,strength){
 const count=p.length/3,ratio=new Float32Array(count)
 const sums=new Float32Array(count),degree=new Uint8Array(count)
 for(let v=0;v<count;v++){
  const n=v*3
  ratio[v]=Math.hypot(p[n],p[n+1],p[n+2])/Math.max(1e-6,Math.hypot(base[n],base[n+1],base[n+2]))
 }
 for(let step=0;step<2;step++){
  sums.fill(0);degree.fill(0)
  for(let j=0;j<indices.length;j+=3){
   const a=indices[j],b=indices[j+1],c=indices[j+2]
   sums[a]+=ratio[b];sums[b]+=ratio[c];sums[c]+=ratio[a]
   degree[a]++;degree[b]++;degree[c]++
  }
  for(let v=0;v<count;v++){
   const h=sums[v]/degree[v]-ratio[v]
   ratio[v]+=strength*h*(.24+.76*smooth(.005,.046,Math.abs(h)))
  }
 }
 for(let k=0;k<p.length;k++)p[k]=base[k]*ratio[Math.floor(k/3)]
}
function normals(p,i){
 const n=new Float32Array(p.length)
 for(let j=0;j<i.length;j+=3){
  const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3,dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2],ex=p[c]-p[a],ey=p[c+1]-p[a+1],ez=p[c+2]-p[a+2]
  for(const k of [a,b,c]){n[k]+=dy*ez-dz*ey;n[k+1]+=dz*ex-dx*ez;n[k+2]+=dx*ey-dy*ex}
 }
 for(let j=0;j<p.length;j+=3){
  const f=1/(Math.hypot(n[j],n[j+1],n[j+2])||1)
  n[j]*=f;n[j+1]*=f;n[j+2]*=f
 }
 return n
}
export function generate(options={},heightAt=()=>.5,lod='near',compact=false){
 const cfg={...defaults,...options}, {rock,kind,width,height,depth,seed,wear,moss}=cfg
 const size=[width,height,depth],stone=lithology[rock]
 if(!stone||size.some(s=>!Number.isFinite(s)||s<.1||s>12)||![wear,moss,cfg.wet].every(x=>x>=0&&x<=1)||!Number.isInteger(seed))throw RangeError('Invalid recipe')
 if(!['near','mid','far'].includes(lod))throw RangeError('Invalid detail level')
 const f=piece({id:'scree',seed,kind,rock:stone.parent||rock,size,segments:segmentsFor(cfg,compact),weathering:wear,transport:kind==='pebble'?.84:.08,age:.77,lod})
 const {positions:p,indices:i}=f
 const noise=createRockNoise((seed^765487)|0),N=(x,y,z)=>noise.fbm3(x,y,z,3)
 const n=normals(p,i),field=new Float32Array(p.length),base=p.slice(),axis=new Float32Array(p.length),bio=new Uint8Array(4*p.length/3)
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 const m=Math.min(...size),scale=Math.min(m,1.7)
 const choose=random(seed^1123),yaw=choose()*6.283185307,cYaw=Math.cos(yaw),sYaw=Math.sin(yaw)
 for(let j=0;j<p.length;j+=3){
  const x=p[j],y=p[j+1],z=p[j+2],u=x/stone.tile,v=y/stone.tile,w=z/stone.tile
  const a=Math.abs(n[j])**4,b=Math.abs(n[j+1])**4,c=Math.abs(n[j+2])**4
  const sum=1/(a+b+c||1)
  axis[j]=a*sum;axis[j+1]=b*sum;axis[j+2]=c*sum
  const scan=(heightAt(w,v)*a+heightAt(u,w)*b+heightAt(u,v)*c)*sum
  const fold=N(x*2.7,y*2.5,z*2.7),peel=N(x*13,y*17,z*13)
  const dz=y+.13*x-.055*z+.05*fold+.012*peel
  const joint=(1-smooth(.012,.205,Math.abs(Math.sin(dz*16+seed))))*stone.bed*(.64+.65*peel)
  const seam=(1-smooth(.003,.033,Math.abs(x-.23*y+.43*z+.04*fold+.015*peel+.1*width)))*(.65+.5*fold)
  const cut=(joint*.034+seam*.043)*(1-.42*wear)
  // Keep long mineral faces quiet. Fracture and spalling cluster along a few joints.
  const X=x*2/width,Y=y*2/height,Z=z*2/depth
  const drift=N(x*.93+5.1,y*1.41,z*1.17+.84)
  const aPlane=X*.52-Y*.81+Z*.29+.119*fold+.022*peel
  const bPlane=Y+.33*X-.18*Z+.034*fold
  const fracture=kind==='boulder'||kind==='field'||kind==='talus'
  const U=X*cYaw-Z*sYaw,W=Z*cYaw+X*sYaw
  // Exposed break faces and a worn lower support cut the base shape on convex planes.
  const ledge=fracture?Math.max(0,.59*Y+.59*U+.18*W-.668)*.27+Math.max(0,.77*Y-.49*U-.35*W-.707)*.20:0
  const support=kind==='slab'?Math.max(1,.82*U+.41*Y+.32*W+.075,.72*W-.51*U+.22*Y+.14,.71*U-.37*W-.54*Y+.09):fracture?Math.max(1,
    .82*Y+.52*U+.48*W+.19,
    .74*Y-.46*U-.47*W+.205,
    -.91*Y+.12*U+.20,
    .79*U-.53*W-.23*Y+.146):1
  const line=fracture?(1-smooth(.002,.046,Math.abs(aPlane-.18)))*smooth(.21,.89,Z+.34*Y-.92*X+drift)*.017
    +(1-smooth(.003,.051,Math.abs(bPlane+.22)))*smooth(.02,.85,-X+.55*Z+.51*fold)*.013:0
  // Hard inclusions survive as the softer beds retreat. Exposed arrises
  // round off, protected recesses retain sharp cracks. Fixed joint phase.
  const exposed=1-Math.abs(n[j+1])**2
  const soft=smooth(.08,.92,wear),runoff=N(5*x+fold,.93*y,5*z)
  const erosion=soft*(.56+.38*fold+.32*drift)
  const bedLoss=stone.bed*(1-smooth(.07,.72,Math.abs(Math.sin(dz*10+seed*.59))))*(.48+.38*runoff+.21*peel)
  const reliefLoss=(.109*bedLoss+.051*smooth(.01,.56,runoff+.25*peel)+.054*joint)*exposed
  const arris=smooth(.52,1,Math.abs(Y))*smooth(.43,.88,Math.max(Math.abs(X),Math.abs(Z)))
  const rounding=arris*(kind==='slab'?.092:.075)
  const rel=scale*((.031*(scan-.5)+.004*peel-line)*(1-.44*soft)-cut*.57+drift*.063-ledge
    -erosion*rounding-soft*reliefLoss)
  // Radial displacement retains the welded, star-shaped surface of the generator.
  const shape=facets(rock,x,y,z,X,Y,Z,fold,peel,runoff)
  const k=1/support+rel/Math.max(.001,Math.hypot(x,y,z))
  for(let d=0;d<3;d++)p[j+d]*=k*shape
  const shelter=clamp(.5-scan+joint*.44+seam*.55+line*7+soft*reliefLoss*3.2)
  const soil=clamp(.6-y/height),slope=n[j+1]
  const habitat=.32*slope+.145*soil+.13*shelter+.36*N(1.65*x,1.65*y,1.65*z)+.27*N(5*x+1,5*y,5*z)+.18*peel+.22*drift+.09*X
  const cover=moss===0?0:smooth(.665,.98,habitat+moss*.96)*smooth(-.52,-.1,slope)*smooth(-.51,-.39,y/height)
  // Mineral weathering, damp rind, runoff and cushion vigour survive all geometry levels.
  // Rain traces are long along gravity. Lateral variations follow the rock, not the camera.
  const trail=N(x*12+.32*fold,y*1.6,z*12+.32*peel)
  const trickle=N(x*31+.84*trail,y*3,z*31+.84*trail)
  const stain=clamp((.26+.67*trail+.39*trickle+.52*shelter+.44*seam-.25*slope+.27*drift)*(.38+1.12*soft)+soft*(.07+.15*bedLoss))
  const rim=smooth(.19,.85,habitat+moss*.83+stain*.14)*smooth(-.77,-.28,slope)*smooth(0,.28,moss)
  const oxide=clamp(.46+.62*N(6*x,5*y,7*z)+.27*peel+.29*fold-.24*stain)
  const vitality=clamp(.49+.85*N(8*x,8*y,8*z)+.3*peel-.2*stain)
  bio.set([stain,rim,oxide,vitality].map(t=>Math.round(t*255)),j/3*4)
  field[j]=cover
  field[j+1]=clamp(1-.39*shelter-.32*joint-.40*seam-5*line)
  field[j+2]=clamp(.26+.72*soil+.54*shelter+.45*fold)
  const cluster=N(x*8.6,y*10,z*8.6)
  const pad=cover**.84*(.013+.011*vitality+.008*peel+.011*cluster+.007*N(x*28,y*28,z*28))*Math.min(1.11,scale)/Math.max(.01,Math.hypot(x,y,z))
  for(let d=0;d<3;d++){
   p[j+d]*=(1+pad)
  }
 }
 relaxRidges(p,i,base,(stone.bed>.5?.34:.24)+.12*wear)
 for(let j=0;j<p.length;j++){
  const d=j%3
  lo[d]=Math.min(lo[d],p[j]);hi[d]=Math.max(hi[d],p[j])
 }
 for(let j=0;j<p.length;j++) {
  const d=j%3;p[j]=((p[j]-lo[d])/(hi[d]-lo[d])-(d===1?0:.5))*size[d]
 }
 const origin=size.map((v,d)=>(-lo[d]/(hi[d]-lo[d])-(d===1?0:.5))*v)
 const extent=sign=>size.map((v,d)=>v*v/(2*f.bounds[2*d+sign]*(hi[d]-lo[d])))
 const frame={origin,positive:extent(1),negative:extent(0)}
 // Match measured moss relief to the final, metre-scaled surface. Radial
 // offsets preserve the welded topology and are attenuated near the supports.
 if(heightAt.nap&&moss>0){
  const geom=normals(p,i),hh=heightAt.nap
  for(let j=0;j<p.length;j+=3)if(field[j]>.03){
   const x=p[j]/.45,y=p[j+1]/.45,z=p[j+2]/.45
   const a=Math.abs(geom[j])**5,b=Math.abs(geom[j+1])**5,c=Math.abs(geom[j+2])**5
   const h=(a*hh(z,y)+b*hh(x,z)+c*hh(x,y))/(a+b+c||1)
   const edge=Math.max(Math.abs(x*.9/width),Math.abs(y*.9/height-1),Math.abs(z*.9/depth))
   const delta=field[j]*(h-.43)*Math.min(.039,m*.026)*(1-smooth(.83,1,edge))
   const X=p[j]-origin[0],Y=p[j+1]-origin[1],Z=p[j+2]-origin[2],fac=delta/Math.max(.01,Math.hypot(X,Y,Z))
   p[j]+=X*fac;p[j+1]+=Y*fac;p[j+2]+=Z*fac
  }
 }
 const raw={cfg,lod,compact,positions:p,indices:i,normals:normals(p,i),field,base,axis,bio,frame}
 return lod==='near'?organize(raw,segmentsFor(cfg,compact)):raw
}
// Reproducible area sampling. More mature colonies keep earlier shoots in place.
export function grow(g){
 const {cfg,positions:p,indices:i,normals:n,field}=g
 const out=[],rgb=[],idx=[],anchor=[]
 const budget=Math.min(g.compact?270:752,triangleLimit(cfg)-i.length/3)
 if(g.lod==='near'&&cfg.moss>0)for(let j=0;j<i.length;j+=3){
  const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3
  if(field[a]+field[b]+field[c]<.05)continue
  const dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2],ex=p[c]-p[a],ey=p[c+1]-p[a+1],ez=p[c+2]-p[a+2]
  const area=.5*Math.hypot(dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex)
  const roll=random(cfg.seed^Math.imul(j+1,15485863))
  const count=Math.floor(roll()+area*(g.compact ? .00165 : .0032)*Math.min(19800,87000/(cfg.width*cfg.height+cfg.depth*(cfg.height+cfg.width))))
  for(let k=0;k<count;k++){
   const r=random(cfg.seed^Math.imul(j+k*1000007,65537)),u=Math.sqrt(r()),v=u*r()
   const sample=(buf,d)=>(1-u)*buf[a+d]+(u-v)*buf[b+d]+v*buf[c+d]
   const f=sample(field,0)
   if(r()>f||idx.length>=3*budget)continue
   const x=sample(p,0),y=sample(p,1),z=sample(p,2)
   const ax=sample(n,0),ay=sample(n,1)+.24,az=sample(n,2),il=1/Math.hypot(ax,ay,az)
   const X=ax*il,Y=ay*il,Z=az*il,inv=1/(Math.hypot(X,Z)||1)
   const tx=Z*inv,tz=-X*inv,sx=Y*tz,sy=Z*tx-X*tz,sz=-Y*tx
   const hue=r(),sun=.41+.51*r()+.17*Y,h=(.0035+.0081*r()**1.65)*(.51+.75*f)
   const spore=r()<.14
   if(idx.length/3+(spore?15:6)>budget)continue
   for(let l=0;l<(spore?5:3);l++){
    const t=2.4*l+r(),cs=Math.cos(t),sn=Math.sin(t),fx=tx*cs+sx*sn,fy=sy*sn,fz=tz*cs+sz*sn
    const radius=h*(l===0?.025:.23+.39*r()),len=h*(.5+.5*r()),w=.00037+r()*.00088
    const q=out.length/3
    function vert(height,side,breadth,s,spor=false){
     anchor.push(x,y,z)
     out.push(x+X*height+fx*side+(sx*cs-tx*sn)*breadth,y+Y*height+fy*side+sy*cs*breadth,z+Z*height+fz*side+(sz*cs-tz*sn)*breadth)
     if(spor)rgb.push(.37*s,.14*s,.029*s)
     else rgb.push((.094+.097*hue)*s*sun,(.166+.109*hue)*s*sun,(.023+.026*hue)*s*sun)
    }
    vert(-.002,0,0,.14);vert(len*.67,radius*.48,-w,.65);vert(len*.62,radius*.47,w,.72);vert(len,radius,0,1.36)
    idx.push(q,q+1,q+2,q+2,q+1,q+3)
    if(l===0&&spore){
     const t=q+4,top=.025+h*1.72
     vert(0,0,-.00045,.35,true);vert(0,0,.00045,.55,true);vert(top,.009,-.00046,1,true);vert(top,.009,.00046,1,true)
     vert(top+.002,.010,-.00145,1.35,true);vert(top+.002,.010,.00145,1.6,true);vert(top+.005,.013,0,1.23,true)
     idx.push(t,t+1,t+2,t+1,t+3,t+2,t+2,t+3,t+4,t+3,t+5,t+4,t+4,t+5,t+6)
    }
   }
  }
 }
 const positions=new Float32Array(out),indices=new Uint16Array(idx); return {positions,anchor:new Float32Array(anchor),colors:new Float32Array(rgb),indices,normals:normals(positions,indices)}
}


