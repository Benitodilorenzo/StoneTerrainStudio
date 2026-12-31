import assert from 'node:assert/strict'
import {terrain,soils} from './boden.mjs'
import {imprints,pressure} from './tritt.mjs'
import {initial} from './hofplan.mjs'
import {earthwork} from './gelaende.mjs'
import {rng} from './reliefraum.mjs'
function meshCheck(m){
 const edges=new Map(),index=m.indices,P=m.positions
 assert(index.length%3===0)
 assert(P.every(Number.isFinite)&&m.pressure.every(Number.isFinite))
 const side=(a,b)=>{
  const slot=Math.min(a,b)*P.length+Math.max(a,b)
  edges.set(slot,(edges.get(slot)||0)+1)
 }
 for(let i=0;i<index.length;i+=3){
  const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
  const area=(P[b+2]-P[a+2])*(P[c]-P[a])-(P[b]-P[a])*(P[c+2]-P[a+2])
  assert(area>1e-10,'Empty or inverted triangle '+i/3)
  side(a,b);side(b,c);side(c,a)
  if(i%33===0){
   const x=(P[a]+P[b]+P[c])/3,y=(P[a+1]+P[b+1]+P[c+1])/3,z=(P[a+2]+P[b+2]+P[c+2])/3
   const dy=Math.abs(y-m.sample(x,z))
   assert(dy<5e-5,'Height '+dy+' an '+[x,z])
  }
 }
 for(const [k,n] of edges){
  if(n===2)continue
  const a=Math.floor(k/P.length),b=k%P.length
  assert(n===1&&((P[a]===P[b]&&Math.abs(P[a])===Math.abs(P[0]))||(P[a+2]===P[b+2]&&Math.abs(P[a+2])===Math.abs(P[2]))),'Open edge '+a+' '+b)
 }
}
const rnd=rng(2664)
for(const [style,side,n,count] of [['clay',38,176,14],['clay',8,202,15],['snow',8,240,20],['meadow',14,54,30],['sand',8,92,114],['earth',90,72,200]]){
 const c={...initial().ground,width:side,depth:side,press:.92,wet:.82,style},g=terrain(c,undefined,n),raw=g.positions.slice()
 const marks=Array.from({length:count},(_,i)=>i===0?[0,0,.151,1,0,1]:[(rnd()-.5)*side,(rnd()-.5)*side,.11+rnd()*.113,.5+rnd()*.65,rnd()*6.28,i%2?1:-1])
 const a=imprints(c,g,marks)
 meshCheck(a)
 assert.deepEqual(raw,g.positions)
 const out={}
 const d=g.sample(0,-.077)-a.sample(0,-.077,out)
 console.log(style,n,count,'Step',mm(d),'mm, grid',a.detail.stepMm,'mm, additional triangles',a.detail.extraTriangles)
 if(count<30)assert(d>.009&&out.compression>=.41)
}
function mm(x){return (x*1000).toFixed(2)}
const c=initial(),q=earthwork(c.ground)
for(const s of c.strokes)q.apply(s)
q.grade([]);const pristine=q.bed.positions.slice()
q.grade(c.items);q.grade([])
assert.deepEqual(q.bed.positions,pristine)
assert(pressure(0,.63,1)[0]>pressure(-.13,-.236,1)[0])
console.log('Ground contact, topology and removal verified.')
