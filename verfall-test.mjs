import {bundle} from './modell-test.mjs'
import {normalize} from './bauplan.mjs'
import {alter,empty,template,world} from './hofplan.mjs'
import {bankShape} from './anschutt.mjs'
import {wall} from './mauer.mjs'
import {fractureField,carve,reveals} from './abbruch.mjs'
import {courtyard} from './musterhof.mjs'
import {prepare,catalogue} from './laborauftrag.mjs'
import {vorlagen} from './bauarten.mjs'
import {strict as assert} from 'node:assert'
const {woodwork,surrounds}=await bundle("export {woodwork} from './bauwerk.mjs';export {surrounds} from './gewande.mjs'")
const cmds=[{op:'add',id:'a',plan:{kind:'wall',height:3.4,thickness:.47,points:[[-4,0],[4,0]],bond:'river',coping:true}},{op:'damage',id:'a',kind:'push',radius:.684,at:[.72,.427,.25],force:.613}]
const old=alter(empty(),cmds[0]),model=alter(old,cmds[1]),wallPlan=model.items[0].plan
assert.deepEqual(prepare({target:'site',commands:cmds}).model,model)
assert.deepEqual(prepare(courtyard('ruine')).model,courtyard('ruine').base)
assert.deepEqual(prepare(courtyard('reet')).model,courtyard('reet').base)
assert(catalogue().targets.site.commands.includes('damage'))
assert.deepEqual(alter(model,{op:'repair',id:'a'}),old)
assert.throws(()=>alter(old,{...cmds[1],radius:Infinity}))
assert.throws(()=>alter(old,{...cmds[1],at:[1,2]}))
assert.throws(()=>alter(old,{...cmds[1],trail:[[1,2,3],[2,3,4]]}))
assert.throws(()=>alter(old,{...cmds[1],force:1.88}))
assert.throws(()=>alter(old,{...cmds[1],kind:'blast'}))
const res=alter(model,{op:'resize',id:'a',axis:0,value:16})
assert.deepEqual(res.items[0].plan.damage[0].trail[0],[1.44,.427,.25])
for(const yaw of [-179,-86,0,45,91]){
 const m=alter(model,{op:'move',id:'a',yaw,x:2,z:-1})
 const o=m.items[0],bank=bankShape(o)
 assert.equal(bank.nearest(...world(o,[.719,.25])).height,0)
 assert(bank.nearest(...world(o,[-3,.25])).height>=3.3)
}
assert.deepEqual(carve([[0,0,4,4]],[[.5,.87],[1,1.3]]),[[0,0,.5,.5],[.87,.87,1,1],[1.3,1.3,4,4]])
const diff=[];reveals([[0,1],[2,3]],[[0,1.4],[2.25,4]],(...v)=>diff.push(v))
assert.deepEqual(diff,[[1,1.4,-1],[2,2.25,1],[3,4,-1]])
const fx=fractureField(wallPlan)
assert(fx.missing(.72,1.42,.25));assert(!fx.missing(-3,1.31,0))
for(const [id,[label,c]] of Object.entries(vorlagen)){
 const p=normalize(c),e=p.edges[0]
 const point=[.5*(e.a[0]+e.b[0]),Math.min(e.a[2],e.b[2])*.481,.5*(e.a[1]+e.b[1])]
 const plan=normalize({...c,damage:[{kind:'erase',radius:.42,trail:[point,[point[0]+.43,point[1]+.62,point[2]]]},{...cmds[1],at:point}]})
 const g=surrounds(plan),wood=woodwork(plan)
 for(const edge of plan.edges){
  const shape=wall({seed:p.spec.seed,rack:plan,width:edge.length,height:p.spec.height,depth:p.spec.thickness,style:'house',edge})
  assert(shape.positions.every(Number.isFinite))
  assert(shape.indices.every(i=>i<shape.positions.length/3))
 }
 let count=0
 for(const mesh of [g,wood].filter(Boolean)){
  const {fixedSets:sets,adjust,fall}=mesh.userData
  const rest=adjust.restore(),array=rest.attributes.position.array
  count+=rest.index.count/3
  for(const a of Object.values(mesh.attributes))assert(a.array.every(Number.isFinite))
  for(let i=3;i>=0;i--){
   for(const a of sets){
    adjust.place(a.item,i,.437)
    assert(a.levels[i].every(q=>Number.isInteger(q)&&q>=0&&q<array.length/3))
   }
   assert(mesh.attributes.position.array.every(Number.isFinite))
  }
  for(const a of sets)adjust.place(a.item,0,0)
  if(fall){
   assert(fall(0))
   assert(mesh.attributes.position.array.some((v,i)=>Math.abs(v-array[i])>.08))
   assert.deepEqual(adjust.restore().attributes.position.array,array)
   assert(fall(.28))
   assert(!fall(4))
   assert.deepEqual(mesh.attributes.position.array,array)
  }
  if(mesh===g)assert(fall)
 }
 console.log(id,count)
}
for(const v of ['fachhaus','fachhof']){
 const roof=normalize({...template(v),covering:'thatch',damage:[{kind:'erase',at:[-.29,3.54,2.62],radius:.713}]})
 const g=woodwork(roof)
 assert(g.attributes.position.array.every(Number.isFinite))
 for(const s of g.userData.fixedSets)for(const l of s.levels)assert(l.every(v=>Number.isInteger(v)&&v<g.attributes.position.count))
}
console.log('Verified ruins, rebuilding, presets, terrain, angles and landing positions.')
