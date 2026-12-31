// Portable authoring document. No DOM, WebGPU or application globals.
import {scenery,terrainObject,preset,soilChanges,objectTitle} from './naturplan.mjs'
import {normalize} from './bauplan.mjs'
import {vorlagen} from './bauarten.mjs'
import {soils} from './boden.mjs'
import {labels} from './sorten.mjs'
export const version='anderswelt-hof-1'
export const TAU=Math.PI*2
export const clone=structuredClone
export const mm=n=>Math.round(n*1000)/1000
export const modes=['raise','lower','level','smooth','wet','dry','path','foot','press','lift','mud']
function check(ok,msg){if(!ok)throw Error(msg)}
function number(n,a,b,tag='Value'){
 check(Number.isFinite(n)&&n>=a&&n<=b,tag+' must be between '+a+' and '+b+'.')
 return n
}
const alias=s=>String(s??'').trim().slice(0,48)
export function template(key){
 if(['well','spring'].includes(key)){
  const old=key==='spring'
  return {kind:'well',style:key,width:old?2.79:2.21,height:old?.743:.954,depth:old?.492:.447,rock:old?'granite':'gneiss',seed:old?671:145,wear:.716,wet:.39,life:.97,moss:old?.86:.334,block:.396}
 }
 check(Object.hasOwn(vorlagen,key),'Unknown preset '+key)
 return clone(vorlagen[key][1])
}
export const templates=Object.fromEntries([...Object.entries(vorlagen).map(([v,[label,item]])=>[v,{label,kind:item.kind}]),['well',{label:'Draw well',kind:'well'}],['spring',{label:'Spring well',kind:'well'}]])
export function validatePlan(p){
 if(scenery(p))return terrainObject(p.recipe,p.sink,p.scale)
 if(p?.kind!=='well')return normalize(p).spec
 check(['well','spring'].includes(p.style??'well'),'Check well type.')
 const item=template(p.style??'well')
 for(const [k,min,max] of [['height',.48,1.53],['width',1.57,4.35],['depth',.098,item.style==='well'?.91:.54],['block',.18,.81],['seed',0,2147483647],...['life','wear','moss','wet'].map(k=>[k,0,1])]){
  item[k]=number(p[k]??item[k],min,max,k)
 }
 item.rock=p.rock??item.rock
 check(Number.isInteger(item.seed)&&Object.hasOwn(labels,item.rock),'Check seed or rock type.')
 return item
}
export function local(o,x,z){
 const a=o.yaw*Math.PI/180,u=Math.cos(a),v=Math.sin(a)
 return [(x-o.x)*u+(z-o.z)*v,(z-o.z)*u-(x-o.x)*v]
}
export function world(o,[x,z]){
 const a=o.yaw*Math.PI/180,u=Math.cos(a),v=Math.sin(a)
 return [o.x+u*x-v*z,o.z+u*z+v*x]
}
export function footprint(p){
 if(scenery(p)){
  const a=p.width/2,b=p.depth/2
  return ['rock','draw'].includes(p.kind)?Array.from({length:24},(_,i)=>[a*Math.cos(i*TAU/24),b*Math.sin(i*TAU/24)]):[[-a,-b],[a,-b],[a,b],[-a,b]]
 }
 return p.kind==='well'?Array.from({length:36},(_,i)=>[Math.cos(i*TAU/36)*p.width*.5,Math.sin(i*TAU/36)*p.width*.5]):p.points.map(v=>v.slice(0,2))
}
export function extent(points){
 const min=[],max=[],size=[],center=[]
 for(let i=0;i<2;i++){
  const a=points.map(p=>p[i]);min.push(Math.min(...a));max.push(Math.max(...a))
  size.push(max[i]-min[i]);center.push((max[i]+min[i])*.5)
 }
 return {min,max,size,center}
}
export function fromStroke(points,config={}){
 const op=clone(config),kind=op.kind??'wall'
 check(['house','wall'].includes(kind),'Draw a wall or house.')
 const {center:[x,z]}=extent(points)
 const shape=points.map(p=>[mm(p[0]-x),mm(p[1]-z),...p.slice(2)])
 const plan=validatePlan({kind,roof:kind==='wall'?'none':'auto',height:kind==='house'?3.1:1.28,...op,points:shape})
 return {x,z,plan}
}
export function edgesOf(p){
 return p.points.slice(0,p.kind==='house'?p.points.length:-1).map((a,i)=>{
  const b=p.points[(i+1)%p.points.length],dx=b[0]-a[0],dz=b[1]-a[1]
  return {a,b,dx,dz,length:Math.hypot(dx,dz),edge:i}
 })
}
// Openings keep their distance ratio while vertices move. The opening width
// is physically invariant. Invalid fits are rejected before committing.
export function reshape(plan,points,allowRoofChange=false){
 check(plan?.kind!=='well'&&Array.isArray(points)&&points.length===plan.points.length,'Keep the same number of corners when moving.')
 const old=edgesOf(plan),p={...plan,points},edges=edgesOf(p)
 if(plan.damage)p.damage=plan.damage.map(s=>({...s,trail:s.trail.map(([x,h,z])=>{
  let best=Infinity,at=[x,h,z]
  for(let i=0;i<old.length;i++){
   const a=plan.points[i],b=points[i],e=old[i],m=edges[i]
   const t=Math.max(0,Math.min(1,((x-a[0])*e.dx+(z-a[1])*e.dz)/(e.length**2)))
   const q=x-a[0]-t*e.dx,r=z-a[1]-t*e.dz,d=q*q+r*r
   if(d<best){
    best=d
    const u=(m.dx*e.dx+m.dz*e.dz)/(m.length*e.length),v=(m.dz*e.dx-m.dx*e.dz)/(m.length*e.length)
    at=[mm(b[0]+t*m.dx+u*q-v*r),h,mm(b[1]+t*m.dz+v*q+u*r)]
   }
  }
  return at
 })}))
 if(allowRoofChange&&plan.kind==='house'){
  const rectangular=edges.length===4&&edges.every((e,i)=>{
   const n=edges[(i+1)%edges.length]
   return Math.abs(e.dx*n.dx+e.dz*n.dz)<.035*e.length*n.length
  })
  if(!rectangular&&plan.crown==='gable')p.crown='plain'
  if(!rectangular&&['gable','hip'].includes(plan.roof))p.roof='auto'
 }
 p.openings=(plan.openings||[]).map(o=>({...o,at:mm(o.at*edges[o.edge].length/old[o.edge].length)}))
 return validatePlan(p)
}
export function resizePlan(p,axis,value){
 if(p.kind==='well')return validatePlan({...p,width:value})
 const {size,center}=extent(p.points)
 check(size[axis]>.001,'Drag a corner in this direction first.')
 return reshape(p,p.points.map(q=>q.map((v,k)=>axis===k?mm(center[axis]+(v-center[axis])*value/size[axis]):v)))
}
function validateItem(o){
 check(o&&typeof o.id==='string'&&/^[a-zA-Z0-9._-]{1,60}$/.test(o.id),'Each object needs a short ID.')
 const plan=validatePlan(o.plan||template(o.template))
 return {id:o.id,name:alias(o.name)||title(plan),x:number(o.x??0,-5000,5000,'X'),z:number(o.z??0,-5000,5000,'Z'),
 yaw:number(o.yaw??0,-36000,36000,'Angle'),plan}
}
export function title(p){
 if(scenery(p))return objectTitle(p)
 if(p.kind==='well')return p.style==='spring'?'Spring well':'Draw well'
 if(p.crown==='battlements')return p.kind==='wall'?'Castle wall':'Watchtower'
 if(p.kind==='wall')return p.bond==='river'?'River stone wall':'Stone wall'
 return p.trim==='frame'?'Timber house':'Stone house'
}
export function stroke(s){
 check(s&&modes.includes(s.mode)&&Array.isArray(s.points)&&s.points.length>0&&s.points.length<=4096,'Check brush stroke.')
 const radius=number(s.radius??(s.mode==='foot'?.154:1.25),.06,9,'Brush radius')
 const points=s.points.map(v=>{
  check(Array.isArray(v)&&v.length>=2&&v.length<=4,'Specify a brush point as [x,z,angle,side].')
  return v.map((n,i)=>mm(number(n,i===3?-1:-5000,i===3?1:5000,'Brush point')))
 })
 let side={}
 if(s.bank){
  const {id,side:n}=s.bank
  check(['raise','lower'].includes(s.mode)&&typeof id==='string'&&id.length>0&&id.length<=80&&[1,-1].includes(n),'Banking requires a structure and side 1 or -1.')
  side={bank:{id,side:n}}
 }
 return {...side,mode:s.mode,radius,power:number(s.power??.54,.005,2,'Brush strength'),points}
}
export function validate(input){
 check(input?.format===version,'Expected site format '+version+'.')
 const a=input.ground||{},style=a.style??'meadow'
 check(Object.hasOwn(soils,style),'Unknown ground type.')
 const ground={style,seed:number(a.seed??425,0,2147483647,'Seed'),size:number(a.size??36,8,90,'Site width')}
 check(Number.isInteger(ground.seed),'Seed must be an integer.')
 for(const [k,v] of Object.entries({relief:.69,wet:.12,soft:.76,press:.8,path:0,life:.46}))ground[k]=number(a[k]??v,0,k==='relief'?2.8:1,k)
 check(Array.isArray(input.items)&&input.items.length<=96,'Maximum 96 objects per site.')
 const items=input.items.map(validateItem),names=new Set()
 for(const o of items){
  check(!names.has(o.id),'Duplicate ID '+o.id);names.add(o.id)
  const {min,max}=extent(footprint(o.plan).map(p=>world(o,p)))
  check([...min,...max].every(v=>Math.abs(v)+.15<=ground.size*.5),'The footprint of '+o.name+' extends beyond the site. Enlarge the terrain.')
 }
 const marks=input.strokes??[]
 check(Array.isArray(marks)&&marks.length<=2048,'Maximum 2,048 strokes per file.')
 let n=0
 const strokes=marks.map(s=>{const data=stroke(s);if(data.bank)check(names.has(data.bank.id),'Missing support for soil bank.');n+=data.points.length;check(n<=64000,'Brush history too large.');return data})
 const light=number(input.light??34,6,79,'Sun elevation')
 return {format:version,name:alias(input.name)||'My site',ground,strokes,items,light}
}
export function nextId(s){let k=s.items.length+1;while(s.items.some(o=>o.id==='bau'+k))k++;return 'bau'+k}
export function alter(source,command){
 const m=clone(source)
 const apply=a=>{
  check(a&&typeof a.op==='string','Specify a command with op.')
  if(a.op==='soil')return soilChanges(a.recipe).forEach(apply)
  if(a.op==='place'){
   const v=a.preset?preset(a.preset):null
   const plan=terrainObject(a.recipe??v?.recipe,a.sink??v?.sink,a.scale??v?.scale)
   return apply({...a,op:'add',plan})
  }
  if(a.op==='add'||a.op==='draw'){
   const rec=a.op==='draw'?fromStroke(a.points,a.plan):{x:a.x,z:a.z,plan:a.plan||template(a.template)}
   m.items.push({...rec,id:a.id??nextId(m),name:a.name,yaw:a.yaw})
  }else if(a.op==='ground')Object.assign(m.ground,a.patch)
  else if(a.op==='brush')m.strokes.push(stroke(a))
  else if(a.op==='clearBrush')m.strokes=[]
  else if(a.op==='set'){for(const k of ['name','light'])if(k in a)m[k]=a[k]}
  else{
   const i=m.items.findIndex(o=>o.id===a.id),o=m.items[i]
   check(o,'No object with ID '+a.id+'.')
   if(scenery(o.plan))check(['move','edit','remove'].includes(a.op),'Open the detail view for this shape.')
   if(a.op==='remove'){
    m.items.splice(i,1)
    m.strokes=m.strokes.filter(v=>v.bank?.id!==o.id)
   }else if(a.op==='move'){
    const prev={...o}
    for(const k of ['x','z','yaw','name'])if(k in a)o[k]=a[k]
    if(a.x!=null||a.z!=null||a.yaw!=null)for(const v of m.strokes)if(v.bank?.id===o.id)v.points=v.points.map(q=>world(o,local(prev,...q)).map(mm))
   }
   else if(a.op==='damage'||a.op==='repair'){
    check(o.plan.kind!=='well','Demolition is available for houses and walls.')
    const damage=a.op==='repair'?[]:[...(o.plan.damage||[]),a]
    o.plan=validatePlan({...o.plan,damage})
   }
   else if(a.op==='edit')o.plan=validatePlan({...o.plan,...a.patch})
   else if(a.op==='vertex')o.plan=reshape(o.plan,a.points,a.adaptRoof===true)
   else if(a.op==='opening')o.plan=validatePlan({...o.plan,openings:[...(o.plan.openings||[]),a.opening]})
   else if(a.op==='resize')o.plan=resizePlan(o.plan,a.axis,a.value)
   else throw Error('Unknown command '+a.op)
  }
 }
 if(Array.isArray(command))command.forEach(apply);else apply(command)
 return validate(m)
}
export const empty=()=>validate({format:version,items:[],name:'New site'})
export function initial(){
 const h=template('fachhaus')
 Object.assign(h,{height:3.1,wear:.54,moss:.26,points:[[-4.5,3.1],[4.5,3.1],[4.5,-3.1],[-4.5,-3.1]]})
 const wall={...template('flussmauer'),height:1.03,points:[[-5.58,.85,.85],[-4.17,.54,1.017],[-1.88,-.17],[.52,-.126,1.1],[2.67,.24],[5.11,-.54,1.02],[6.36,-2.16,.83]]}
 return validate({format:version,name:'Mill yard',ground:{seed:423,style:'meadow',size:38,relief:.84},items:[
 {id:'stube',x:.98,z:-2.06,plan:h},
 {id:'brunnen',x:-6.61,z:2.32,template:'well'},
 {id:'rain',x:-.66,z:6.62,plan:wall}
 ],strokes:[
 {mode:'path',radius:1.11,power:.84,points:Array.from({length:36},(_,i)=>[-1.73-.355*i+.41*Math.sin(i*.27),.7+.204*i+.727*Math.sin(i*.186)])},
 {mode:'path',radius:1.36,power:.76,points:Array.from({length:24},(_,i)=>[-.75-.287*i,.72+.211*i+.58*Math.sin(i*.23)])}
 ]})
}

