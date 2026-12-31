import {bundle} from './modell-test.mjs'
import {normalize} from './bauplan.mjs'
import {vorlagen} from './bauarten.mjs'
import assert from 'node:assert/strict'
const {woodwork}=await bundle("export {woodwork} from './bauwerk.mjs'")
let worst=1,count=0,groups=0,shared=0,maxe=0
for(const id of ['fachhaus','fachhof','feldhaus','kuestenhof'])for(const seed of [118,976,46378,1233])for(const roofAge of [0,.83,1]){
 const obj={...vorlagen[id][1],covering:'thatch',seed,roofAge}
 if(id==='kuestenhof')Object.assign(obj,{trim:'wood',crown:'plain',roof:'gable'})
 if(id==='feldhaus')Object.assign(obj,{trim:'wood',roof:'hip'})
 const g=woodwork(normalize(obj)),fit=g.userData.adjust
 const {normal:{array:n},position:{array:p},lumber:{array:r},uv:{array:u}}=g.attributes
 // The thickness roll of the eave is smooth. The roof faces at the
 // ridge meet at a deliberate crease and are tested independently.
 const bypos=new Map()
 for(let i=0;i<r.length/4;i++){
    if(r[i*4+3]!==3||r[i*4+1]<.01)continue
    const key=[...p.slice(i*3,i*3+3),...u.slice(i*2,i*2+2)].map(v=>Math.round(v*1e5)).join(',')
    if(bypos.has(key)){
      const j=bypos.get(key)
      if(r[4*j+2]===r[4*i+2]){
        ++shared
        const diff=Math.hypot(n[3*i]-n[3*j],n[3*i+1]-n[3*j+1],n[3*i+2]-n[3*j+2])
        maxe=Math.max(maxe,diff)
      }
    }else bypos.set(key,i)
 }
 // During collapse a normal must remain non-zero before GPU normalization.
 for(const s of g.userData.fixedSets){
   if(r[4*s.levels[0][0]+3]!==3)continue
   ++groups
   for(const l of [0,1,2])for(const t of [.25,.5,.75]){
     fit.place(s.item,l,t)
     for(const i of s.levels[l]){
       const m=Math.hypot(n[i*3],n[i*3+1],n[i*3+2])
       assert.ok(m>.48&&m<1.002)
       assert.ok(Number.isFinite(u[i*2]+u[i*2+1]+p[i*3]+p[i*3+1]+p[i*3+2]))
       if(m<worst)worst=m
       ++count
     }
   }
 }
}
console.log({minNormalLength:worst,verticesTested:count,groups,eavePairs:shared,maxNormalDelta:maxe})
assert(shared>2000&&maxe<1e-5)
