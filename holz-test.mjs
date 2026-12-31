import {bundle} from './modell-test.mjs'
import {normalize} from './bauplan.mjs'
import {vorlagen} from './bauarten.mjs'
import assert from 'node:assert/strict'
const {woodwork}=await bundle("export {woodwork} from './bauwerk.mjs'")
for(const id of ['fachhaus','fachhof','feldhaus','kuestenhof'])for(const covering of ['thatch','shingles']){
 const obj={...vorlagen[id][1],covering}
 if(id==='kuestenhof')Object.assign(obj,{trim:'wood',crown:'plain',roof:'gable'})
 if(id==='feldhaus')Object.assign(obj,{trim:'wood',roof:'hip'})
 const g=woodwork(normalize(obj)),fit=g.userData.adjust
 const sums=[0,0,0,0],roof=[0,0,0,0]
 for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
 for(const s of g.userData.fixedSets){
  const read=(l,t)=>{
   fit.place(s.item,l,t)
   const pos=g.attributes.position.array
   const triangles=[],L=s.levels[l]
   for(let i=0;i<L.length;i+=3){
    const tri=L.slice(i,i+3)
    const keys=tri.map(v=>pos.subarray(3*v,3*v+3).join(','))
    if(new Set(keys).size<3)continue
    for(const k of tri){
     const n=g.attributes.normal.array.subarray(k*3,k*3+3)
     assert.ok(Math.hypot(...n)>.999)
     const al=g.attributes.lumber.array
     const edge=al[k*4+3]===3
     const surface=edge?'~'+n.join(',')+'~'+al.subarray(k*4,k*4+4).join(','):''
     triangles.push(keys[tri.indexOf(k)]+'~'+g.attributes.uv.array.subarray(k*2,k*2+2).join(',')+surface)
    }
   }
   return triangles
  }
  for(const i of [0,1,2]){
   const a=read(i,1),b=read(i+1,0)
   assert.ok(a.length===b.length&&a.every((v,k)=>v===b[k]),id+' '+covering+' L'+i+' → L'+(i+1)+' Transition at '+s.item+' : '+a.find((v,k)=>v!==b[k]))
  }
  s.levels.forEach((v,i)=>{sums[i]+=v.length/3;if(s.zone==='roof')roof[i]+=v.length/3})
 }
 assert.ok(sums[0]>sums[3])
 assert.ok(fit.restore().index.count/3===sums[0])
 console.log(id,covering,sums,'Roof only',roof)
}
