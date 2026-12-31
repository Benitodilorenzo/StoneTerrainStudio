import assert from 'node:assert/strict'
import {generate,defaults,grow,lithology} from './rock.mjs'
import {lower,pick,destination} from './levels.mjs'
import {attach} from './bridge.mjs'
const check=(g)=>{
 const {positions:p,indices:i,normals:n,cfg}=g
 assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite)&&g.field.every(Number.isFinite))
 const max=[-Infinity,-Infinity,-Infinity],min=[Infinity,Infinity,Infinity]
 for(let j=0;j<p.length;j++){
  const k=j%3;max[k]=Math.max(max[k],p[j]);min[k]=Math.min(min[k],p[j])
 }
 for(const [k,d] of [cfg.width,cfg.height,cfg.depth].entries())assert.ok(Math.abs(max[k]-min[k]-d)<1e-5)
 assert.equal(min[1],0)
 const edges=new Map()
 for(let j=0;j<i.length;j+=3)for(let k=0;k<3;k++){
  const a=i[j+k],b=i[j+(k+1)%3]
  assert.ok(a!==b&&3*a<p.length&&3*b<p.length)
  const id=Math.min(a,b)*p.length+Math.max(a,b)
  edges.set(id,(edges.get(id)||0)+1)
 }
 for(const v of edges.values())assert.equal(v,2)
}
for(const rock of Object.keys(lithology))for(const kind of ['field','boulder','talus','menhir','slab','pebble']){
 const recipe={rock,kind,width:1.75,depth:.8,height:2.1,seed:1975}
 const g=generate(recipe,undefined,'near',true)
 check(g)
 assert.deepEqual(g.positions,generate(recipe,undefined,'near',true).positions)
}
const g=generate(defaults)
check(g)
for(const [width,depth,cap,body] of [[3,4,30000,13824],[4.99,2,30000,13824],[5,4,50000,24576],[8,7,50000,24576]]){
 const q=generate({width,depth,height:1,wear:1,moss:1,rock:'gohrisch',seed:782,kind:'slab'})
 check(q)
 assert.equal(q.indices.length/3,body)
 assert.ok((q.indices.length+grow(q).indices.length)/3<=cap)
 let children=q
 for(const [j,k] of ['half','ridge','mid','shelf','low','far'].entries()){
  const count=body/2**(j+1)
  const reduced=lower(q,k)
  assert.equal(reduced.indices.length/3,count)
  assert.ok(reduced.indices.every(v=>v*3<reduced.positions.length))
  const p=reduced.positions,d=destination(children),i=children.indices
  assert.deepEqual(d.subarray(0,p.length),p)
  for(let n=0;n<reduced.indices.length;n+=3){
   const [a,b,c]=reduced.indices.subarray(n,n+3),m=i[n*2+2]
   assert.deepEqual([...i.subarray(n*2,n*2+6)],[c,a,m,b,c,m])
   for(let v=0;v<3;v++)assert.equal(d[m*3+v],Math.fround((p[3*a+v]+p[3*b+v])/2))
  }
  children=reduced
 }
}
for(const [d,level] of [[2.5,'fine'],[4,'half'],[5,'ridge'],[8,'mid'],[10,'shelf'],[12,'low'],[14,'far'],[16,'far'],[20,'detail'],[30,'detail'],[40,'depth'],[60,'depth'],[150,'card']])assert.equal(pick(5000,'',d),level)
const dry=generate({moss:0})
assert.equal(grow(dry).indices.length,0)
const records={}
const batch={get(name){return records[name]??={f:[0,0],i:[],v(p,c,u,v){assert.ok([...p,...c,u,v].every(Number.isFinite));this.f.push(0)}}}}
const small=generate(defaults,undefined,'near',true)
attach(batch,small,grow(small),{x:22,z:10,heading:.3})
assert.equal(records.outcrop.f.length,2+small.positions.length/3)
assert.ok(records.moss.f.length>2)
for(const part of Object.values(records))assert.ok(part.i.every(i=>i>=2&&i<part.f.length))
const byPosition=new Map()
for(let i=0;i<g.positions.length;i+=3)byPosition.set(g.positions.subarray(i,i+3).join(','),i)
for(const name of ['half','ridge','mid','shelf','low','far']){
 const l=lower(g,name)
 assert.ok(l.indices.every(v=>v*3<l.positions.length))
 for(let i=0;i<l.positions.length;i+=3){
  const n=byPosition.get(l.positions.subarray(i,i+3).join(','))
  assert.ok(Number.isInteger(n))
  for(const key of ['base','axis','field','normals']){
   assert.deepEqual(l[key].subarray(i,i+3),g[key].subarray(n,n+3))
  }
  assert.deepEqual(l.bio.subarray(i/3*4,i/3*4+4),g.bio.subarray(n/3*4,n/3*4+4))
 }
}
assert.equal(pick(82,'depth'),'depth')
assert.equal(pick(82,'detail'),'depth')
assert.equal(pick(33,'card'),'card')
assert.equal(pick(70,'card'),'depth')
assert.ok(grow(g).indices.length<=3*768)
assert.equal(grow(lower(g,'mid')).indices.length,0)
console.log('Verified exact material, surface and contact samples on all sublevels, edge collapse, shoot budget.')
console.log(Object.keys(lithology).length*6,'combinations: deterministic, closed edges & dimensions; high detail, bare stone and Life batch interface passed')
