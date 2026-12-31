// Scene interchange. Dimensions are derived from normalized recipes on every load.
import {defaults} from './rock.mjs'
import {labels} from './sorten.mjs'
import {nature,types,recipe,toRecipe} from './rezept.mjs'
const check=(q,t)=>{if(!q)throw Error(t)}
export const shapes={field:'Fieldstone',boulder:'Boulder',pebble:'Pebble',slab:'Slab',talus:'Broken rock',menhir:'Standing stone'}
export const outlines=Object.keys(shapes)
function checkKeys(obj,allowed){
 check(obj&&typeof obj==='object'&&!Array.isArray(obj),'Provide a JSON object.')
 for(const k of Object.keys(obj))check(allowed.includes(k),'Unknown property '+k)
}
export function rock(o){
 const patch=o.patch||{},a={...defaults,kind:'boulder',...o.base,...patch,light:{az:-49,alt:31,...o.base?.light,...patch.light}}
 checkKeys(a,[...Object.keys(defaults),'format','light'])
 check(Object.hasOwn(labels,a.rock)&&outlines.includes(a.kind),'Check rock type or shape.')
 const number=(v,l,h,k)=>check(Number.isFinite(v)&&v>=l&&v<=h,k+' out of range '+l+' to '+h)
 for(const k of ['width','height','depth'])number(a[k],.25,10,k)
 for(const k of ['wear','moss','wet'])number(a[k],0,1,k)
 number(a.seed,0,2147483647,'seed');check(Number.isInteger(a.seed),'Seed must be an integer.')
 number(a.light.az,-180,180,'az');number(a.light.alt,3,89,'alt')
 return {...a,light:{az:a.light.az,alt:a.light.alt},format:'anderswelt-rock-1'}
}

export const rockFormat='anderswelt-rock-1', natureFormat='anderswelt-nature-1'
export const scenery=p=>!!p&&['rock','cliff','draw','study'].includes(p.kind)
export const study=(mode,style)=>({format:natureFormat,...recipe(mode,style),stamps:[],...(mode==='draw'?{masks:[null,null,null]}:{})})
export function terrainObject(input,sink,scale){
 const stone=input.format===rockFormat
 const r=stone?rock({base:input}):{format:natureFormat,...nature(input)}
 if(r.batch)throw Error('Select a single wall for the site.')
 if(r.mode==='ground')throw Error('The ground profile applies to the terrain.')
 if(r.style==='plan')return r.plan
 if(['well','spring'].includes(r.style))return {...r,kind:'well'}
 const coast=r.style==='coast'
 scale??=coast?.04:1
 sink??=stone?.13:r.mode==='wall'?0:.06
 check(Number.isFinite(scale)&&scale>=.005&&scale<=3,'Choose a scale from 0.5 to 300 percent.')
 check(Number.isFinite(sink)&&sink>=-3&&sink<=12,'Choose an embed depth from −3 to 12 m.')
 const kind=stone?'rock':r.mode==='wall'?'study':r.mode
 const width=r.width*scale*(coast?10:1)
 return {kind,recipe:r,scale,sink,width,height:r.height*scale,depth:r.depth*scale*(coast?4:1)}
}
export const objectTitle=p=>p.kind==='rock'?labels[p.recipe.rock]+' · '+shapes[p.recipe.kind]:types[p.recipe.mode][p.recipe.style]
export function sourcePlan(p){
 if(scenery(p))return p.recipe
 if(p.kind==='well')return {...study('wall',p.style),...p}
 return toRecipe(p)
}
export function soilChanges(input){
 const r=nature(input)
 check(r.mode==='ground','Ground profile expected.')
 const patch=Object.fromEntries(['style','seed','wet','soft','press','path','life','relief'].map(k=>[k,r[k]]))
 const changes=[{op:'ground',patch}]
 for(const [x,z,radius,power,mode,angle] of r.stamps){
  const last=changes.at(-1),pt=[x,z,angle]
  const rad=Math.max(.06,radius),force=Math.max(.005,Math.min(2,power))
  if(last.mode===mode&&last.radius===rad&&last.power===force&&last.points.length<4096)last.points.push(pt)
  else changes.push({op:'brush',mode,radius:rad,power:force,points:[pt]})
 }
 return changes
}
export const library={
 granite:['Boulder',()=>rock({})],sandstone:['Sandstone',()=>rock({patch:{rock:'gohrisch',kind:'slab',seed:782,width:3.18,height:1.04,depth:2.41,moss:.41}})],
 free:['Freeform',()=>study('draw','free')],arete:['Rock ridges',()=>study('cliff','arete')],gorge:['Gorge',()=>study('cliff','gorge')],shelter:['Overhang',()=>study('cliff','shelter')],
 coast:['Rocky coast',()=>study('cliff','coast')],ruin:['Round window',()=>study('wall','ruin')],gate:['Arch',()=>study('wall','gate')]
}
export function preset(name){
 check(Object.hasOwn(library,name),'Unknown nature preset.')
 const obj=library[name][1]()
 return terrainObject(obj,undefined,obj.style==='coast'?.04:obj.mode==='cliff'?.48:1)
}
