import assert from 'node:assert/strict'
import {earthwork} from './gelaende.mjs'
import {bankShape,bankTarget,support} from './anschutt.mjs'
import {initial,alter,validate,world} from './hofplan.mjs'
const source=initial(),land={...source.ground,size:28,relief:0}
for(const radius of [.19,.4,1.1,1.75,4.8]){
 const ridge=[]
 for(const mode of ['raise','lower']){
  const q=earthwork(land);q.grade([])
  const heights=[0]
  for(let j=1;j<=30;j++){
   q.apply({points:[[0,0]],radius,power:.57,mode})
   q.grade([])
   heights.push(Math.abs(q.bed.sample(0,0)))
  }
  let steep=0
  for(let i=0;i<80;i++)steep=Math.max(steep,Math.abs(q.bed.sample(q.h*i,0)-q.bed.sample(q.h*(i+1),0))/q.h)
  assert(steep<1.09)
  assert(heights[30]<.80*30*heights[1])
  assert(heights[30]-heights[29]<.75*heights[1])
  if(ridge.length)assert.deepEqual(ridge,heights);else ridge.push(...heights)
  if(mode==='raise')console.log(radius,'m, displacement after 1 / 8 / 30 strokes in mm',...[1,8,30].map(i=>Math.round(heights[i]*1000)), 'steepest point',Math.round(Math.atan(steep)*180/Math.PI))
 }
}
const wall={...source.items[2],x:0,z:0,plan:{...source.items[2].plan,height:2.4,points:[[-6,0],[3,0],[3,-4]]}}
const s=bankShape(wall)
assert.equal(bankTarget([wall],[0,.12],1.6,{x:1,z:7},null).side,1)
assert.equal(bankTarget([wall],[0,-.12],1.6,{x:1,z:-7},null).side,-1)
assert.equal(bankTarget([wall],[0,-.5],1.6,{x:1,z:7},null),null)
const house=source.items[0],root=support({id:'wurzel',path:[[0,0],[1,.5],[3,.23]],radius:[.4,.28,.075],height:[1,.8,.2]})
assert(root.nearest(.4,.1).r>root.nearest(2.6,.1).r)
for(const o of [wall,house,source.items[1]]){
 for(const yaw of [0,27,73,170]){
  const item={...o,yaw},C=bankShape(item)
  const edge=C.edges[0]
  const q=C.nearest(edge.x+edge.dx*edge.length*.18,edge.z+edge.dz*edge.length*.18)
  const side=q.outside
  const xy=d=>[q.x+q.nx*d*side,q.z+q.nz*d*side]
  const pad=earthwork(land),p=pad.bed,items=[item],H=pad.grade(items).heights.get(item.id)
  const front=xy(q.r+.12),back=xy(-q.r-.16)
  const before=p.sample(...front),old=p.sample(...back)
  const mark={bank:{id:item.id,side},mode:'raise',power:.73,radius:1.75,points:Array(10).fill(front)}
  pad.apply(mark)
  assert.equal(pad.grade(items).heights.get(item.id),H)
  assert.equal(p.sample(...back),old)
  assert(p.sample(...front)>before+.14,[item.id,yaw,p.sample(...front),before,back,front])
  if(item.plan.kind==='house'){
   const door=world(item,[-4.5+3.053,3.54]),prior=pad.bed.sample(...door)
   pad.apply({...mark,points:Array(6).fill(door)})
   pad.grade(items)
   assert.equal(pad.bed.sample(...door),prior)
  }
  assert.deepEqual(pad.bed.positions.slice(),(pad.grade(items),pad.bed.positions))
  pad.apply({...mark,mode:'lower'})
  pad.grade(items)
  assert(Math.abs(p.sample(...front)-before)<1e-6)
 }
}
const s0=alter(source,{op:'brush',mode:'raise',bank:{id:'rain',side:1},points:[[1,7]]})
const s1=alter(s0,{op:'move',id:'rain',x:-1.66})
assert.deepEqual(s1.strokes.at(-1).points,[[0,7]])
assert.deepEqual(alter(s1,{op:'remove',id:'rain'}).strokes,source.strokes)
assert.throws(()=>alter(s0,{op:'brush',mode:'raise',bank:{id:'Missing',side:1},points:[[1,7]]}))
console.log('Banking, rotation, wells, root profile, foundation and removal verified')
