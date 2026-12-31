import {prepare,catalogue} from './laborauftrag.mjs'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const catalog=catalogue()
for(const x of catalog.examples)prepare(x)
for(const name of Object.keys(catalog.targets.site.templates)){
 const p=prepare({target:'site',base:'empty',commands:[{op:'add',id:'a',template:name}],view:{mode:'viewSize',id:'a',px:75}})
 assert.deepEqual(prepare(p.model).model,p.model)
}
const doc=prepare(JSON.parse(await readFile('Beispiel-Hofauftrag.json','utf8'))).model
assert.deepEqual(prepare(doc).model,doc)
for(const style of ['clay','snow','field','forest','earth','sand','meadow','leaves']){
 const q=prepare({base:doc,commands:[{op:'ground',patch:{style}}]})
 assert.equal(q.model.ground.style,style)
}
console.log('Templates verified',Object.keys(catalog.targets.site.templates).length,doc.name)
