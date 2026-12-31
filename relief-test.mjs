import {wall,masonry,refine} from './mauer.mjs'
import {terrain,soils} from './boden.mjs'
import {escarpment,sculpt} from './reliefraum.mjs'
import assert from 'node:assert/strict'
const check=(g)=>{
 const n=g.positions.length/3
 assert.ok(n>0&&g.indices.length>0&&g.indices.length%3===0)
 assert.ok(g.positions.every(Number.isFinite)&&g.indices.every(i=>i<n))
 if(g.uv)assert.ok(g.uv.length===2*n&&g.uv.every(Number.isFinite))
}
const cfg={seed:374,style:'gate',width:6.4,depth:.58,height:3.1,wear:.49,soft:.62,wet:.13,moss:.22,life:.79,block:.432,bend:0,batch:false,slope:.53,relief:.78,press:.83,path:.62,light:35}
for(const style of ['gate','house','dry','rubble','ruin']){
 for(const d of [{},{seed:0,width:3.2,height:.8,depth:.2,bend:-2.65,block:.18,wear:1},{seed:7,width:11.2,height:5.7,depth:2.1,bend:2.65,block:.81,wear:.5}]){
  const c={...cfg,...d,style}
  const a=wall(c);check(a)
  const m=masonry(c,a.holes)
  assert.ok(m.height.every(Number.isFinite))
  const b=refine(c,a,m);check(b)
  assert.ok(b.indices.length>a.indices.length)
 }
}
console.log('15 wall cases')
for(const style of Object.keys(soils)){
 const a=terrain({...cfg,style,depth:9},undefined,126);check(a)
 const t={},u={},v={}
 a.sample(0,0,t)
 a.paint(0,0,.2,1,'foot');a.sample(0,0,u)
 a.paint(0,0,.3,1,'wet');a.sample(0,0,v)
 assert.ok(t.height>u.height&&u.height===v.height&&u.wet<v.wet)
 for(let j=0;j<a.indices.length;j+=81){
  const p=a.positions
  const get=k=>(p[3*a.indices[j]+k]+p[3*a.indices[j+1]+k]+p[3*a.indices[j+2]+k])/3
  assert.ok(Math.abs(a.sample(get(0),get(2))-get(1))<.000005)
 }
}
console.log('8 ground styles with pressure, moisture and mesh contact')
for(const style of ['coast','gorge','escarpment']){
 for(const s of [.05,.94]){
  const c={...cfg,style,rock:style==='gorge'?'basalt':'slate',width:9,depth:6,height:8,seed:21,slope:s}
  check(escarpment(c,true));check(escarpment(c))
 }
}
console.log('6 cliffs at two resolutions')
const filled=new Uint8Array(192**2).fill(1)
for(const mask of [[null,null,null],[filled,filled,filled],[null,null,filled]]){
 const a=sculpt(cfg,mask);check(a)
 for(const [k,d] of [cfg.width,cfg.height,cfg.depth].entries()){
  const p=a.positions.filter((_,i)=>i%3===k)
  assert.ok(Math.abs(Math.max(...p)-Math.min(...p)-d)<1e-5)
 }
}
console.log('3 mask boundary cases')
