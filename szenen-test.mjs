import assert from 'node:assert/strict'
import {alter,empty,initial,validate,footprint,validatePlan,template,templates} from './hofplan.mjs'
import {prepare,catalogue} from './laborauftrag.mjs'
import {preset,study,terrainObject,sourcePlan} from './naturplan.mjs'
const input=initial(),clean=JSON.stringify(input)
for(const name of Object.keys(catalogue().targets.site.objects)){
 const p=preset(name),model=alter(input,{op:'place',preset:name,id:'studie',yaw:3})
 const q=model.items.at(-1).plan
 assert.deepEqual(p,q,name)
 assert.ok(footprint(q).length>=4)
 assert.deepEqual(validate(JSON.parse(JSON.stringify(model))),model)
 assert.deepEqual(prepare(model).model,model)
 assert.deepEqual(alter(model,{op:'remove',id:'studie'}),input)
 assert.throws(()=>alter(model,{op:'vertex',id:'studie',points:[]}))
 assert.throws(()=>alter(model,{op:'damage',id:'studie'}))
}
assert.equal(JSON.stringify(input),clean)
for(const key of Object.keys(templates)){
 const plan=validatePlan(template(key)),r=sourcePlan(plan)
 assert.deepEqual(validatePlan(terrainObject(r)),plan,key)
}
const m=study('draw','free')
m.masks[0]=Buffer.alloc(192*192,64).toString('base64')
const doc=prepare([{op:'place',recipe:m,sink:.11,x:1}]).model
assert.deepEqual(doc.items[0].plan.recipe.masks,m.masks)
assert.throws(()=>prepare([{op:'place',recipe:{...m,masks:['bad']}}]))
assert.throws(()=>alter(doc,{op:'place',preset:'unknown'}))
assert.throws(()=>alter(doc,{op:'place',preset:'coast',scale:1}))
assert.throws(()=>alter(doc,{op:'place',preset:'granite',scale:-1}))
assert.throws(()=>alter(doc,{op:'place',preset:'granite',sink:NaN}))
const ground=study('ground','clay')
ground.stamps=[[1,.5,.18,.62,'foot',.14],[1.6,.5,.18,.62,'foot',.11]]
const changed=alter(doc,{op:'soil',recipe:ground})
assert.equal(changed.ground.style,'clay')
assert.deepEqual(changed.items,doc.items)
assert.equal(changed.strokes[0].points.length,2)
assert.equal(changed.ground.size,empty().ground.size)
console.log('Mixed scene round trips, templates, profiles, masks and invalid inputs verified.')

