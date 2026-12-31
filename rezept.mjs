import {soils} from './boden.mjs'
import {normalize,sampleHouse} from './bauplan.mjs'
export const types={
 wall:{house:'House facade',plan:'Draw house or wall',rubble:'Rubble wall',dry:'Dry stone wall',ruin:'Woodland oculus',gate:'Arch',well:'Draw well',spring:'Overgrown spring well'},
 cliff:{coast:'Rocky coast',gorge:'Overgrown gorge',escarpment:'Dipping strata',shelter:'Sandstone · Overhang',arete:'Granite · Ridges'},
 ground:Object.fromEntries(Object.entries(soils).map(([k,a])=>[k,a[0]])),
 draw:{free:'Freeform'}
}
export function recipe(mode,style=Object.keys(types[mode])[0]){
 const c={mode,style,seed:374,rock:'gneiss',width:6.4,depth:.58,height:3.1,wear:.49,soft:.62,wet:.13,moss:.22,life:.79,block:.432,bend:0,batch:false,slope:.53,relief:.78,press:.83,path:.62,light:35}
 if(mode==='draw')Object.assign(c,{width:3.5,height:2.56,depth:1.9,moss:.38,rock:'granite'})
 if(mode==='ground')Object.assign(c,{width:8,depth:8,wet:style==='clay'?.69:style==='snow'?.02:.14,path:['forest','meadow','leaves','earth'].includes(style)?.81:0,life:style==='meadow'?.9:.7,soft:style==='snow'?.96:.63})
 if(mode==='cliff')Object.assign(c,{width:23,height:13.6,depth:10.3,slope:style==='gorge'?.23:.65,wet:style==='gorge'?.72:.24,moss:style==='gorge'?.74:.39,rock:style==='gorge'?'basalt':style==='coast'?'granite':'slate',life:.88,light:style==='coast'?25:35})
 if(style==='shelter')Object.assign(c,{width:27.5,depth:13.9,height:14.1,rock:'gohrisch',life:.94,soft:.34,wear:.66,slope:.49,moss:.54,seed:1621,wet:.39,light:23})
 if(style==='arete')Object.assign(c,{width:28,depth:13.7,height:18.46,rock:'granite',life:.63,soft:.09,wear:.69,slope:.41,moss:.47,seed:8235,wet:.16,light:39})
 if(style==='plan'){
  const p=normalize(sampleHouse).spec
  Object.assign(c,p,{depth:p.thickness,plan:p});for(const k of ['openings','points','kind','roof','thickness'])delete c[k]
 }
 if(style==='coast')Object.assign(c,{formation:'auto',height:67,width:54,depth:28,soft:.14,wear:.63,light:23,rock:'gneiss',moss:.62})
 if(style==='ruin')Object.assign(c,{rock:'limestone',moss:.67,wear:.9,height:3.9,block:.235,life:1})
 if(style==='well'||style==='spring')Object.assign(c,{width:style==='well'?2.21:2.79,height:style==='well'?.954:.743,depth:style==='well'?.447:.492,rock:style==='well'?'gneiss':'granite',seed:style==='well'?145:671,wear:.716,wet:.39,life:.97,moss:style==='well'?.334:.86,block:.396})
 if(style==='gate')Object.assign(c,{height:4.7,width:7,depth:1.2,rock:'gohrisch',block:.36})
 if(style==='dry')Object.assign(c,{height:1.14,bend:1.47,rock:'slate',block:.27})
 if(style==='rubble')Object.assign(c,{height:1.6,rock:'granite',block:.37})
 return c
}
export const defs={
 width:['Width',1,12,.1],height:['Height',.6,8,.1],depth:['Depth',.35,8,.05],
 block:['Stone size',.18,.81,.01],bend:['Bend',-2.65,2.65,.05,' rad'],
 moss:['Moss'],wet:['Wetness'],life:['Growth'],wear:['Weathering'],soft:['Roundness'],light:['Sun elevation',6,76,1,'°'],
 roofAge:['Roof age'],rise:['Gable or roof height',.25,6,.05,' m'],slope:['Setback'],relief:['Terrain relief',0,1.8,.01,' %'],press:['Softness'],path:['Footpath']
}
export function limits(mode,id,style){
 const k=defs[id]
 if(mode==='cliff'&&['width','height','depth'].includes(id)){
  if(style==='coast')return ({width:['Coast length',7,85,.5,' m'],height:['Height scale',3,113,.5,' m'],depth:['Projections',4,48,.5,' m']})[id]
  return [k[0],...({width:[7,39,.2],height:[3,22,.1],depth:[4,16,.1]})[id],' m']
 }
 if(['well','spring'].includes(style)&&['depth','width','height'].includes(id))return ({width:['Diameter',1.57,4.35,.01,' m'],height:['Rim height',.48,1.53,.01,' m'],depth:['Water level',.098,style==='well'?.91:.54,.01,' %']})[id]
 if(style==='plan'&&id==='depth')return ['Strength',.2,1.2,.01,' m']
 if(style==='plan'&&id==='height')return ['Height',.58,8,.01,' m']
 if(mode==='wall'&&id==='depth')return ['Strength',.2,2.1,.01,' m']
 if(mode==='wall'&&id==='width')return ['Width',3.2,16,.1,' m']
 if(mode==='wall'&&id==='height')return ['Height',.8,7,.1,' m']
 if(mode==='ground'&&['width','depth'].includes(id))return [k[0],3,16,.1,' m']
 if(mode==='ground'&&id==='soft')return ['Soft hills',0,1,.01,' %']
 return k.length===1?[k[0],0,1,.01,' %']:k.length===4?[...k,' m']:k
}

import {labels} from './sorten.mjs'
export function nature(obj){
 if(obj?.kind&&obj?.points&&!obj?.format)return nature(toRecipe(obj))
 const {mode,style}=obj
 if(obj.format!=='anderswelt-nature-1'||!Object.hasOwn(types,mode)||!Object.hasOwn(types[mode],style))throw Error('Unknown study')
 const next=recipe(mode,style)
 for(const k of Object.keys(next)){
  if(typeof next[k]==='number'){
   const [_,lo,hi]=defs[k]?limits(mode,k,style):['',0,2147483647]
   if(!Number.isFinite(obj[k])||obj[k]<lo||obj[k]>hi)throw Error('Invalid value for '+k)
   next[k]=obj[k]
  }
 }
 if(!Object.hasOwn(labels,obj.rock)||!Number.isInteger(obj.seed))throw Error('Invalid recipe')
 if(style==='coast'){
  if(!['auto','arch','fold','caldera'].includes(obj.formation??'auto'))throw Error('Missing coast shape.')
  next.formation=obj.formation??'auto'
 }
 next.rock=obj.rock;next.batch=mode==='wall'&&obj.batch===true
 if(!Array.isArray(obj.stamps)||obj.stamps.length>4000||obj.stamps.some(a=>!Array.isArray(a)||a.length!==6||![a[0],a[1],a[2],a[3],a[5]].every(Number.isFinite)||a[2]<=0||a[2]>2||!['press','foot','wet','lift'].includes(a[4])))throw Error('Invalid tracks')
 if(style==='plan'){next.plan=normalize(obj.plan).spec;next.batch=false}

 if(mode==='draw'&&(!Array.isArray(obj.masks)||obj.masks.length!==3||!obj.masks.every(v=>v==null||typeof v==='string'&&v.length===49152&&/^[a-zA-Z0-9+/]+$/.test(v))))throw Error('Specify three 192 × 192 masks or null.')
 return {...next,stamps:obj.stamps,...(mode==='draw'?{masks:obj.masks}:{})}
}
export function toRecipe(input){
 const plan=normalize(input).spec
 const item={format:'anderswelt-nature-1',...recipe('wall','plan'),plan,stamps:[]}
 for(const k of ['height','wear','seed','light','wet','moss','rock','block','life','rise'])item[k]=plan[k]
 item.depth=plan.thickness
 return item
}
