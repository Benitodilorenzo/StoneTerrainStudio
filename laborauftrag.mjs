// JSON front door shared by a headless client and local tests, no renderer needed.
import {initial,empty,alter,validate,templates,modes,version,validatePlan} from './hofplan.mjs'
import {normalize} from './bauplan.mjs'
import {kuesten,vorlagen} from './bauarten.mjs'
import {recipe,types,nature,toRecipe,defs,limits} from './rezept.mjs'
import {rock,outlines,library} from './naturplan.mjs'
import {levels} from './levels.mjs'
import {labels} from './sorten.mjs'
const check=(q,t)=>{if(!q)throw Error(t)}
const list=(o)=>Object.fromEntries(Object.entries(o).map(([k,a])=>[k,a[0]]))

const construction={
 coverings:['shingles','thatch'],roofAge:[0,1],
 damage:{kind:['erase','push'],radius:[.17,3.8],force:[.02,1],trail:'Building-local [x, y, z] points in metres. For a push use at:[x,y,z].',maxStrokes:96,maxPoints:1536,reset:'repair'},
 bank:{modes:['raise','lower'],id:'object id',side:[-1,1],frame:'side 1 is left normal [-dz,dx] in XZ. World positions in points.'}}
export function catalogue(){
 return {format:'anderswelt-labor-1',units:'metres, [x,z] in plan, +Y up, camera and targets in [x,y,z]',targets:{
  site:{...construction,format:version,base:['empty','initial','complete site JSON'],templates,objects:list(library),place:{recipe:'anderswelt-rock-1 | anderswelt-nature-1',preset:'objects key',scale:[.005,3],sink:[-3,12]},brushes:modes,commands:['place','soil','add','draw','move','edit','opening','resize','vertex','damage','repair','remove','brush','ground','set','clearBrush'],angle:'clockwise yaw in degrees, foot angle in radians',views:['orbit','plan','stand','camera','viewSize'],export:['json','obj','atlas144','jpg']},
  nature:{...construction,format:'anderswelt-nature-1',modes:types,profiles:{...list(vorlagen),...list(kuesten)},bond:['mixed','field','river','slabs','courses'],trim:['wood','stone','frame'],roof:['none','gable','hip','flat','auto'],openings:['door','window','arch','round'],formation:['auto','arch','fold','caldera'],stamps:['press','foot','wet','lift'],maskPlanes:['front','side','top'],views:['whole','detail','eye','camera','corner','far'],export:['json','obj','jpg','atlas144 (single building only)']},
  rock:{format:'anderswelt-rock-1',kinds:outlines,lod:['auto',...levels],views:['whole','macro','eye','distance','metres'],export:['json','forest','jpg','atlas121']}
 },stones:labels,examples:[
  {target:'site',commands:[{op:'add',id:'wirt',template:'fachhaus'},{op:'add',template:'well',z:6},{op:'brush',mode:'foot',points:[[0,4,.2,1]]}]},
  {target:'site',commands:[{op:'place',preset:'granite',x:3,z:-2}]},
  {target:'nature',template:'bergfried',patch:{height:6.7}},
  {target:'nature',mode:'cliff',style:'coast',template:'brandungstor'},
  {target:'nature',mode:'ground',style:'clay',stamps:[[0,0,.15,.68,'foot',.16]]},
  {target:'nature',mode:'draw',masks:[null,null,null]},
  {target:'rock',patch:{kind:'slab',rock:'slate'}}
 ]}
}
function checkKeys(obj,allowed){
 check(obj&&typeof obj==='object'&&!Array.isArray(obj),'Provide a JSON object.')
 for(const k of Object.keys(obj))check(allowed.includes(k),'Unknown property '+k)
}
const wrap=(mode,style,meta={})=>({format:'anderswelt-nature-1',...recipe(mode,style),stamps:[],...meta})
function natureJob(q){
 let p=q.base,patch=q.patch??{}
 if(q.template){
  const k=q.template
  if(k==='well'||k==='spring')p=wrap('wall',k)
  else if(Object.hasOwn(vorlagen,k))p=toRecipe(vorlagen[k][1])
  else if(Object.hasOwn(kuesten,k))p=wrap('cliff','coast',kuesten[k][1])
  else throw Error('Unknown study preset '+k)
 }
 if(!p){
  const {mode,style}=q
  check(Object.hasOwn(types,mode)&&(!style||Object.hasOwn(types[mode],style)),'Check study type and variant.')
  p=wrap(mode,style)
 }
 if(p.kind==='well')p=wrap('wall',p.style||'well',validatePlan(p))
 else if(p.kind&&p.points)p=toRecipe(p)
 if(p.style==='plan'){
  if(patch.depth!==undefined){patch={...patch,thickness:patch.depth};delete patch.depth}
  checkKeys(patch,[...Object.keys(p.plan),'style','shutters','walk','brace','bay','buttress','merlon','pitch','walkWidth','roofAge','covering','damage'])
  p=toRecipe({...p.plan,...patch})
 }else{
  checkKeys(patch,Object.keys(p).filter(k=>!['mode','style','format','masks','stamps'].includes(k)))
  p={...p,...patch}
 }
 if(q.stamps!==undefined){check(p.mode==='ground','Tracks require natural ground.');p.stamps=q.stamps}
 if(p.mode==='draw')p.masks=q.masks??p.masks??[null,null,null]
 check(!q.images||p.mode==='draw','Image masks require draw mode.')
 const n=nature(p)
 return {format:'anderswelt-nature-1',...n}
}
export function prepare(input){
 let q=structuredClone(input)
 check(q&&typeof q==='object','Provide a job as a JSON object.')
 if(Array.isArray(q))q={target:'site',commands:q}
 if(q.format===version)q={target:'site',base:q}
 else if(q.format==='anderswelt-nature-1'||q.kind==='well'||q.kind&&q.points)q={target:'nature',base:q}
 else if(q.format==='anderswelt-rock-1')q={target:'rock',base:q}
 else if(q.format&&q.format!=='anderswelt-labor-1')throw Error('Unknown job format.')
 const target=q.target||'site'
 const keys=['format','target','base','view']
 let model
 if(target==='site'){
  checkKeys(q,[...keys,'commands','samples'])
  model=q.base==='initial'?initial():!q.base||q.base==='empty'?empty():validate(q.base)
  if(q.commands)model=alter(model,q.commands)
  check(!q.samples||Array.isArray(q.samples)&&q.samples.length<=4096&&q.samples.every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)),'Specify ground queries as a list of [x,z] pairs.')
 }else if(target==='nature'){
  checkKeys(q,[...keys,'mode','style','template','patch','stamps','masks','images'])
  model=natureJob(q)
 }else if(target==='rock'){
  checkKeys(q,[...keys,'patch','splash'])
  model=rock(q)
 }else throw Error('Set target to site, nature or rock.')
 const view=typeof q.view==='string'?{mode:q.view}:q.view||{}
 const v=catalogue().targets[target].views
 check(view&&typeof view==='object'&&!Array.isArray(view)&&(!view.mode||v.includes(view.mode)),'Set view to '+v.join(', ')+' angeben.')
 if(view.lod!=null){
  if(target==='rock')check(['auto',...levels].includes(view.lod),'Unknown rock level.')
  else check([-2,-1,0,1,2,3].includes(view.lod),'Choose a level from -2 to 3.')
 }
 if(view.mode==='corner')check(['outside','inside','over'].includes(view.side??'outside'),'Check corner view.')
 if(view.az!=null)check(Number.isFinite(view.az),'Specify azimuth in degrees.')
 if(view.alt!=null)check(Number.isFinite(view.alt)&&view.alt>=-90&&view.alt<=90,'Specify elevation in degrees.')
 if(view.mode==='camera')check([view.eye,view.target].every(arr=>Array.isArray(arr)&&arr.length===3&&arr.every(Number.isFinite)),'Specify camera and target as XYZ vectors.')
 if(view.mode==='camera')check(Math.hypot(...view.eye.map((a,i)=>a-view.target[i]))>.02,'Camera and target must be distinct.')
 if(target==='site'&&(view.mode==='viewSize'||view.lod===-2))check(model.items.length,'Specify a structure for the image view.')
 if(target==='nature'&&(view.mode==='far'||view.lod===-2))check(model.mode==='wall'&&!model.batch,'Impostors require a single structure.')
 if(['viewSize','far'].includes(view.mode))check(Number.isFinite(view.px??100)&&(view.px??100)>=4&&(view.px??100)<=4000,'Image size must be 4 to 4,000 px.')
 if(view.mode==='metres')check(Number.isFinite(view.metres)&&view.metres>.01&&view.metres<2000,'Missing distance in meters.')
 if(view.mode==='corner')check(model.plan&&Number.isInteger(view.index??0)&&(view.index??0)>=0&&(view.index??0)<model.plan.points.length,'Invalid corner.')
 if(target==='site'&&view.id)check(model.items.some(o=>o.id===view.id),'Object not found.')
 if(q.images)check(Array.isArray(q.images)&&q.images.length<4&&q.images.every(v=>Number.isInteger(v?.index)&&v.index>=0&&v.index<=2&&typeof v.file==='string'),'Provide images as a list with index and file.')
 if(q.splash)check(Array.isArray(q.splash)&&q.splash.length<=3&&q.splash.every(q=>Array.isArray(q)&&q.length===2&&q.every(x=>Number.isFinite(x)&&Math.abs(x)<=1)),'Use up to three splashes in normalized screen coordinates.')
 if(target==='nature'&&model.plan)normalize(model.plan)
 return {target,model,view,samples:q.samples,images:q.images,splash:q.splash}
}
export function describe(mode,style){
 check(Object.hasOwn(types,mode)&&Object.hasOwn(types[mode],style),'Check study type and variant.')
 const config=recipe(mode,style)
 return {config,ranges:Object.fromEntries(Object.keys(defs).filter(k=>k in config).map(k=>[k,limits(mode,k,style)]))}
}
