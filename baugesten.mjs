import {footprint,world,local,edgesOf,reshape,template,mm,nextId,extent,validatePlan,clone} from './hofplan.mjs'
import {clamp} from './reliefraum.mjs'
import {$} from './bau-ui.mjs'
import {bankTarget} from './anschutt.mjs'
import {planInk,visibleSides} from './grundriss.mjs'
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const plus=(p,t)=>[mm(p[0]+t[0]),mm(p[1]+t[1])]
const minus=(p,t)=>[mm(p[0]-t[0]),mm(p[1]-t[1])]
const eq=(a,b)=>len(a,b)<.038
const projection=(a,b,p)=>{
 const x=b[0]-a[0],z=b[1]-a[1],t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*z)/Math.max(x*x+z*z,1e-8))
 return [a[0]+x*t,a[1]+z*t]
}
const rect=([x,z],[a,b])=>[[Math.min(a,x),Math.max(z,b)],[Math.max(a,x),Math.max(z,b)],[Math.max(a,x),Math.min(z,b)],[Math.min(a,x),Math.min(z,b)]]
export function gestures({ui:u,model,scene:s,find,busy,show,call,run,choose,resetTool,complete,tip}){
 const canvas=s.canvas,lines=$('lines')
 let contact=null,press=null,hover=null,polygon=[],hot=-1,snapLast=0,turnHot=false
 const grip=$('grip')
 function label(xy,msg){
  grip.hidden=!msg
  if(!msg)return
  grip.textContent=msg
  grip.style.left=clamp(xy[0]+16,6,Math.max(6,canvas.clientWidth-grip.offsetWidth-7))+'px'
  grip.style.top=clamp(xy[1]-grip.offsetHeight-13,5,canvas.clientHeight-44)+'px'
 }
 function snap(v){
  if(!v)return null
  return u.snap?v.map(a=>Math.round(a*4)/4):v.map(mm)
 }
 function mouse(e){
  const box=canvas.getBoundingClientRect()
  return [e.clientX-box.left,e.clientY-box.top]
 }
 function planLine(p,color,closed=false,dots=true,dash=''){
  if(!p||p.length<1||p.some(x=>x[2]>1||x[2]<-1))return ''
  const str=p.map(q=>q.slice(0,2).join(',')).join(' ')
  return '<polyline points="'+str+(closed?' '+p[0].slice(0,2).join(','):'')+'" stroke="'+color+'" stroke-dasharray="'+dash+'"/>'+
  (dots?p.map(([x,y],j)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(hot===j?7:5)+'"/>').join(''):'')
 }
 const screen=(q,alt=.018,abs=false)=>s.point([q[0],alt+(abs?0:s.sample(q[0],q[1]).height),q[1]])
 const anchors=(o,p=o.plan)=>footprint(p).map(q=>screen(world(o,q),s.alignment(o.id)+.027,true))
 const rotateInfo=o=>{
  if(!o||s.mode()==='stand'||u.opening||u.where)return
  const p=footprint(o.plan),level=s.alignment(o.id)+.027
  const center=screen([o.x,o.z],level,true)
  let north=screen(world(o,[0,Math.min(-.2,...p.map(q=>q[1]))]),level,true)
  if(s.mode()==='orbit'){
   const a=anchors(o)
   const candidates=a.slice(0,o.plan.kind==='wall'?-1:a.length).map((q,i)=>{
    const b=a[(i+1)%a.length]
    return [(.5*q[0]+.5*b[0]),(.5*q[1]+.5*b[1]),Math.max(q[2],b[2])]
   }).filter(v=>v[2]<=1&&v[1]>45&&v[1]<canvas.clientHeight-52&&v[0]>22&&v[0]<canvas.clientWidth-22)
   if(!candidates.length)return
   if(o.plan.kind==='wall'){
    north=candidates.sort((a,b)=>Math.abs(a[0]-center[0])-Math.abs(b[0]-center[0]))[0]
   }else north=candidates.sort((a,b)=>b[1]-a[1])[0]
   const h=[north[0],north[1]+39]
   if(a.some(q=>len(q,h)<23))h[0]+=31
   return {center,north,h}
  }
  const distance=len(center,north)
  const h=plus(north,minus(north,center).map(q=>q*34/Math.max(distance,1)))
  return {center,north,h}
 }
 const openingHandles=o=>{
  if(!o?.plan.openings)return []
  const a=edgesOf(o.plan)
  const vis=o.plan.kind==='house'&&s.mode()!=='plan'?visibleSides(o,s.eye().position):null
  return o.plan.openings.map((slot,i)=>{
   const e=a[slot.edge]
   const mid=world(o,[e.a[0]+e.dx*slot.at/e.length,e.a[1]+e.dz*slot.at/e.length])
   const v=screen(mid,s.alignment(o.id)+slot.sill+.5*slot.height,true)
   return {i,e,v,slot,show:(!vis||vis[e.edge])&&Math.abs(v[2])<1}
  }).filter(x=>x.show)
 }
 function overlay(){
  const o=find(),sp=press?.preview||o
  const plan=s.mode()==='plan'
  let html=plan?planInk(model(),u.selected,press?.preview,q=>screen(q,0,true),u.snap):''
  if(u.where){
   const q=press?.v||hover
   if(q){
    const from=screen(q,0,true),valid=s.walk.free(...q)
    const col=valid?'#ffcd72':'#ff845f'
    html+='<circle cx="'+from[0]+'" cy="'+from[1]+'" r="9" style="fill:'+col+'"/>'
    if(press&&hover)html+=planLine([from,screen(hover,0,true)],col,false,true)
   }
   if(lines.innerHTML!==html)lines.innerHTML=html
   return
  }
  if(u.tool==='select'&&sp&&(s.mode()!=='stand'||press||u.opening)){
   const a=anchors(sp)
   if(!plan&&sp.plan.kind==='house'){
    const visible=visibleSides(sp,s.eye().position)
    for(let i=0;i<a.length;i++)if(visible[i])html+=planLine([a[i],a[(i+1)%a.length]],'#ffcf74',false,false)
   }else html+=planLine(a,'#ffcf74',sp.plan.kind!=='wall',false)
   const vis=!plan&&sp.plan.kind==='house'?visibleSides(sp,s.eye().position):null
   if(sp.plan.kind!=='well'&&!sp.plan.recipe&&!u.opening&&s.mode()!=='stand')for(const [i,[x,y,z]] of a.entries()){
    if(z>1||z<-1||vis&&!vis[i]&&!vis[(i+a.length-1)%a.length])continue
    html+='<circle data-vertex="'+i+'" class="handle '+(hot===i?'hot':'')+'" cx="'+x+'" cy="'+y+'" r="'+(hot===i?8:6)+'"/>'
   }
   const spin=rotateInfo(sp)
   if(spin){
    const {north,h:[x,y]}=spin
    html+=planLine([north,[x,y]],'#ffcf74',false,false,'3 2')
    html+='<g id="turn" class="'+(turnHot?'hot':'')+'" transform="translate('+x+','+y+')"><circle cx="0" cy="0" r="13"/><path d="M5 -2 A5 5 0 1 0 5 2 M2 -2 H6 V-6" fill="none" stroke="#674622" stroke-width="1.7"/></g>'
   }
   if(u.opening==='move')for(const {i,v} of openingHandles(sp)){
    html+='<g data-slot="'+i+'" transform="translate('+v[0]+','+v[1]+')"><circle r="9"/><path d="M-5 0 H5 M-2 -3 L-5 0 L-2 3 M2 -3 L5 0 L2 3" fill="none" stroke="#674622" stroke-width="1.4"/></g>'
   }
   else if(u.opening&&hover)html+=planLine([screen(hover)],'#fdc760')
  }
  if(u.tool==='ruin'&&hover&&hover.pos){
   const push=u.damageKind==='push',color=push?'#ffaf62':'#ffe7b0'
   const p=s.point(hover.pos),eye=s.eye()
   const distance=eye.position.distanceTo({x:hover.pos[0],y:hover.pos[1],z:hover.pos[2]})
   const r=clamp(canvas.clientHeight*u.damageRadius/(Math.max(.15,distance)*2*Math.tan(eye.fov*Math.PI/360)),3,canvas.clientHeight)
   if(press?.path?.length>1)html+='<polyline style="fill:none;stroke:'+color+';stroke-opacity:.33;stroke-width:'+2*r+';stroke-linecap:round;stroke-linejoin:round" points="'+press.path.map(a=>a.join(',')).join(' ')+'"/>'
   html+='<g id="rupture" transform="translate('+p[0]+' '+p[1]+')"><circle r="'+r+'" style="stroke:'+color+';fill:'+color+';fill-opacity:.13;stroke-width:2"/><path d="M-5 0H5M0 -5V5" stroke="'+color+'"/></g>'
  }
  if(polygon.length)html+=planLine([...polygon,...(hover?[hover]:[])].map(q=>screen(q)),'#fff6b8',u.tool==='house',true)
  else if(['house','wall','well','nature'].includes(u.tool)&&hover){
   const outline=press?.corners||footprint(u.tool==='nature'?u.pendingPlan:template(u.template)).map(q=>plus(hover,q))
   html+=planLine(outline.map(q=>screen(q)),'#fff2bb',u.tool!=='wall',!!press?.corners,'6 4')
  }
  if(hover&&['ground','tracks'].includes(u.tool)){
   const r=u.brush==='foot'?.155:u.radius
   if(contact&&u.bank){
    const {q,side}=contact,walk=(f,t)=>screen([q.x+q.nx*side*(q.r+t)-q.nz*f,q.z+q.nz*side*(q.r+t)+q.nx*f],.046)
    const ring=Array.from({length:37},(_,i)=>walk(r*Math.cos(i*Math.PI/36),.015+r*Math.sin(i*Math.PI/36)))
    html+='<g id="bankEdge" style="stroke-width:2.6px">'+planLine(ring,'#ffcb71',true,false)+'</g>'
   }else{
   const c=Array.from({length:53},(_,i)=>screen(plus(hover,[r*Math.cos(i*.12),r*Math.sin(i*.12)])))
   html+=planLine(c,'#fff5cf',true,false)
   }
  }
  if(lines.innerHTML!==html)lines.innerHTML=html
 }
 function draw(){
  overlay()
  const e=s.eye(),p=s.controls.target,d=e.position.distanceTo(p)
  const px=e.isOrthographicCamera?canvas.clientHeight*e.zoom/(e.top-e.bottom):canvas.clientHeight/(2*Math.tan(e.fov*Math.PI/360)*d)
  const m=px<14?5:px>310?.25:px>146?.5:1
  $('scale').firstElementChild.style.width=(px*m)+'px'
  $('scale').lastElementChild.textContent=String(m)+' m'
  $('north').style.transform='rotate('+s.controls.getAzimuthalAngle()+'rad)'
  $('north').style.setProperty('--turn',-s.controls.getAzimuthalAngle()+'rad')
 }
 const onCanvas=(xy)=>xy[0]>=0&&xy[1]>=0&&xy[0]<canvas.clientWidth&&xy[1]<canvas.clientHeight
 const hit=(o,xy)=>{
  if(o?.plan.kind==='well'||o?.plan.recipe||!o)return -1
  if(s.mode()==='stand')return -1
  const p=anchors(o),edges=o.plan.kind==='house'&&s.mode()==='orbit'?visibleSides(o,s.eye().position):null
  return p.findIndex((q,i)=>q[2]<=1&&len(q,xy)<13&&(!edges||edges[i]||edges[(i+p.length-1)%p.length]))
 }
 function clear(){
  label(null,'');turnHot=false;canvas.style.cursor='';polygon=[];contact=null;hover=null;press=null;hot=-1;s.controls.enabled=true;overlay()
 }
 function mouseShape(v,shift){
  const p=press.o.plan,points=p.points.map(a=>a.slice()),j=press.at
  const q=local(press.o,...v).map(mm)
  const rectangle=points.length===4&&p.kind==='house'&&points.every(([x,z],i)=>{
    const b=points[(i+1)%4]
    return Math.abs(x-b[0])<.001||Math.abs(z-b[1])<.001
   })
  if(rectangle&&!shift){
   for(const k of [(j+1)%4,(j+3)%4]){
    const axis=Math.abs(points[k][0]-points[j][0])<.001?0:1;points[k][axis]=q[axis]
   }
  }
  points[j].splice(0,2,...q)
  return points
 }
 function markup(points,mode){
  const m={...press.stroke,points}
  press.stroke.points.push(...points);press.brushLevel=s.preview(m,press.brushLevel)
 }
 function trail(v){
  const b=u.brush,r=b==='foot'?.151:u.radius,step=b==='foot'?u.stride:Math.max(.061,r*.241)
  if(!press.stroke){
   press.stroke={mode:b,radius:r,power:u.power,points:[]}
   if(contact){
    press.stroke.bank={id:contact.id,side:contact.side}
    tip(b==='lower'?'Undo bank':'Bank soil against wall',false,1200)
   }
   press.last=v;press.side=1
   if(b!=='foot')markup([[...v]],b)
   return
  }
  const span=len(v,press.last)
  if(span<step)return
  const [dx,dz]=minus(v,press.last).map(x=>x/span),points=[]
  let count=Math.floor(span/step)
  while(count-->0&&points.length<160){
   const q=plus(press.last,[dx*step,dz*step])
   if(b!=='foot')points.push(q)
   else{
    const add=a=>{
     const side=press.side
     const f=plus(a,[dz*.094*side,-dx*.094*side])
     points.push([...f,mm(Math.atan2(-dx,-dz)+.07*side),side])
     press.side*=-1
    }
    if(!press.stroke.points.length&&!points.length)add(press.last)
    add(q)
   }
   press.last=q
  }
  if(points.length)markup(points,b)
 }
 function guide(xy){
  contact=null
  if(u.tool!=='ground'||!['raise','lower'].includes(u.brush))return snap(s.groundAt(...xy))
  const locked=press?.stroke?.bank
  const canBank=u.bank&&model().items.length&&(!press||locked)
  const {point,hit}=press?{point:s.groundAt(...xy,press.reference)}:s.brushAt(...xy,canBank)
  if(canBank){
   const eye=s.mode()==='plan'?null:s.eye().position
   contact=bankTarget(model().items,point,u.radius,eye,hit,locked)
   if(contact)return contact.place.map(mm)
   if(locked)return null
  }
  return snap(point)
 }
 // Paint into the surface first touched. Continuing over an opening
 // cannot cut a second wall across the room.
 function breach(xy){
  const h=s.pick(...xy)
  const o=h&&model().items.find(q=>q.id===h.id&&q.plan.kind!=='well'&&!q.plan.recipe)
  if(!o)return null
  const [x,y,z]=h.point,[a,b]=local(o,x,z)
  let n=h.face
  if(y-s.alignment(o.id)<o.plan.height-.089){
   const E=edgesOf(o.plan).map(e=>({...e,d:len([a,b],projection(e.a,e.b,[a,b]))})).sort((l,r)=>l.d-r.d)[0]
   const l=world(o,E.a),r=world(o,E.b)
   n=[r[1]-l[1],0,l[0]-r[0]]
  }
  return {o,pos:h.point,n}
 }
 function across(p,v,record){
  const [x,y,z]=v,h=y-s.alignment(p.o.id),q=local(p.o,x,z)
  const value=[q[0],h,q[1]].map(mm),last=p.trail.at(-1)
  if(h<-.76||h>p.o.plan.height+(p.o.plan.rise||0)+1.2)return
  if(last){
   const d=Math.hypot(...last.map((w,i)=>w-value[i]))
   if(d<Math.max(.03,u.damageRadius*.166)||d>Math.max(3.2,u.damageRadius*4)||p.trail.length>=384)return
  }
  p.trail.push(value);p.path.push(record)
 }
 function down(e){
  if(e.button!==0||busy()||!e.isPrimary||e.altKey)return
  if(u.tool==='ruin'&&!u.where){
   e.preventDefault();e.stopImmediatePropagation()
   const xy=mouse(e)
   hover=breach(xy)
   if(!hover){tip('Click a wall or roof.',false,1900);overlay();return}
   canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);s.controls.enabled=false
   press={...hover,what:'breach',id:e.pointerId,xy,path:[],trail:[]}
   across(press,hover.pos,xy)
   overlay();return
  }
  const xy=mouse(e),v=u.where?s.groundAt(...xy,0):guide(xy)
  if(!v&&u.tool!=='select')return
  e.preventDefault();e.stopImmediatePropagation();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)
  s.controls.enabled=false;hover=v
  const o=find()
  press={xy,v,id:e.pointerId}
  label(null,'')
  if(u.where){press.what='placeEye';overlay();return}
  if(u.tool==='select'){
   const at=u.opening?-1:hit(o,xy)
   const spin=rotateInfo(o)
   if(spin&&len(spin.h,xy)<15){
    const start=Math.atan2(xy[1]-spin.center[1],xy[0]-spin.center[0])
    Object.assign(press,{what:'turn',o,start,center:spin.center,handle:spin.h})
   }else if(u.opening==='move'){
    const v=openingHandles(o).find(t=>len(xy,t.v)<14)
    if(v){
     const a=world(o,v.e.a),b=world(o,v.e.b)
     const first=s.wallAt(...xy,a,b)
     if(first)Object.assign(press,{what:'slide',o,i:v.i,a,b,first,slot:v.slot})
    }
    if(!press.what)tip('Drag the round handle inside the opening.',false,1700)
   }else if(at>=0)Object.assign(press,{o,at,what:'vertex'})
   else if(u.opening)press.what='opening'
   else{
    const pick=s.pick(...xy)
    if(pick){
     const t=model().items.find(obj=>obj.id===pick.id)
     choose(t.id)
     const origin=s.groundAt(...xy,pick.point[1])
     Object.assign(press,{what:'move',o:t,plane:pick.point[1],origin,level:s.alignment(t.id)})
    }else press.what='none'
   }
  }else if(['ground','tracks'].includes(u.tool)){
   press.what='stroke'
   press.reference=contact?s.alignment(contact.id):s.sample(...v).height
   trail(v)
  }else press.what='new'
  overlay()
 }
 function move(e){
  if(busy()||!e.isPrimary||e.buttons&6)return
  const xy=mouse(e)
  if(u.where){
   hover=s.groundAt(...xy,0)
   canvas.style.cursor='crosshair'
   if(hover)label(xy,s.walk.free(...(press?.v||hover))?(press?'View direction':'Stand here'):'Choose open ground')
   overlay();return
  }
  if(u.tool==='ruin'){
   if(!press)hover=breach(xy)
   else if(press.what==='breach'&&u.damageKind==='erase'&&onCanvas(xy)){
    const pos=s.markAt(...xy,press.pos,press.n)
    if(pos){hover={...hover,pos};across(press,pos,xy)}
   }
   canvas.style.cursor=hover?'crosshair':'default';overlay();return
  }
  if(!press&&u.tool==='select'&&!u.opening){
   const o=find(),handle=rotateInfo(o)
   hot=hit(o,xy);turnHot=handle&&len(handle.h,xy)<16
   canvas.style.cursor=turnHot?'grab':hot>=0?'move':'default'
   const room=o?.plan.kind==='house'
   label(xy,turnHot?'Rotate structure':hot>=0?(room?'Drag corner · Shift for free movement':'Drag wall point'):'')
   overlay();return
  }
  if(press&&e.pointerId!==press.id)return
  const v=guide(xy)
  if(!v&&u.tool!=='select')return
  hover=v
  if(!press){canvas.style.cursor='crosshair';overlay();return}
  if(len(press.xy,xy)>4)press.moved=true
  if(!press.moved)return
  if(press.what==='turn'){
   const {o,start,center}=press
   const diff=s.mode()==='orbit'?(press.xy[0]-xy[0])*.012:Math.atan2(xy[1]-center[1],xy[0]-center[0])-start
   let angle=o.yaw+diff*180/Math.PI
   const step=u.snap||e.shiftKey?15:1
   const yaw=(Math.round(angle/step)*step+36180)%360-180
   press.preview={...o,yaw}
   s.position(o.id,o.x,o.z,yaw,s.alignment(o.id))
   label(xy,yaw+'° · Shift for 15° steps')
  }
  if(press.what==='slide'){
   const {o,i,a,b,first,slot}=press,q=s.wallAt(...xy,a,b)
   if(!q)return
   const length=len(a,b)
   const d=((q[0]-first[0])*(b[0]-a[0])+(q[1]-first[1])*(b[1]-a[1]))/length
   const openings=clone(o.plan.openings)
   openings[i].at=mm(u.snap?Math.round((slot.at+d)*4)/4:slot.at+d)
   try{
    const plan=validatePlan({...o.plan,openings})
    press.preview={...o,plan};u.slot=i
    tip(openings[i].at.toFixed(2)+' m from start of wall',false,750)
   }catch(e){tip(e.message,true,1100)}
  }
  if(press.what==='move'){
   const {o,plane,origin,level}=press,q=s.groundAt(...xy,plane)
   if(!q||!origin)return
   const [x,z]=snap(plus([o.x,o.z],minus(q,origin)))
   press.preview={...o,x,z};s.position(o.id,x,z,o.yaw)
  }
  if(press.what==='vertex'){
   const at=s.groundAt(...xy,s.alignment(press.o.id)+.027)
   if(at){
    const points=mouseShape(snap(at),e.shiftKey)
    press.preview={...press.o,plan:{...press.o.plan,points}}
    const span=extent(points).size
    label(xy,span.map(v=>v.toFixed(2)).join(' × ')+' m')
   }
  }
  if(press.what==='stroke')trail(v)
  if(press.what==='new'&&u.draw==='quick'){
   press.corners=u.tool==='house'?rect(press.v,v):[press.v,v]
   const [x,z]=minus(press.v,v)
   tip(u.tool==='house'?Math.abs(x).toFixed(2)+' × '+Math.abs(z).toFixed(2)+' m':Math.hypot(x,z).toFixed(2)+' m',false,750)
  }
  overlay()
 }
 function place(a){
  const id=nextId(model())
  if(u.tool==='nature')return run({op:'add',id,plan:u.pendingPlan,x:a.v[0],z:a.v[1]},id)
  const p=template(u.template)
  p.seed=(p.seed??374)+model().items.length*173+model().strokes.length
  if(a.corners){
   if(p.kind==='house'){
    p.roof=p.roof==='none'&&p.crown!=='battlements'?'auto':p.roof==='gable'?'auto':p.roof
    if(p.crown==='gable')p.crown='plain'
   }
   delete p.openings;delete p.points
   return run({op:'draw',id,points:a.corners,plan:p},id)
  }
  return run({op:'add',id,plan:p,x:a.v[0],z:a.v[1]},id)
 }
 function finish(){
  const count=u.tool==='house'?3:2
  if(polygon.length<count){tip('Place at least '+count+' corners.',true);return}
  const vertices=polygon.slice()
  const status=place({corners:vertices})
  status?.then(ok=>{if(ok)polygon=[]})
 }
 function addOpening(xy){
  const o=find()
  if(!o||o.plan.kind==='well'||o.plan.recipe)return
  const p=o.plan,k=u.opening,pick=s.pick(...xy,o.id)
  const v=pick?[pick.point[0],pick.point[2]]:s.groundAt(...xy,s.alignment(o.id))
  if(!v)return
  const q=local(o,...v)
  const rows=edgesOf(p).map(e=>{
   const a=projection(e.a,e.b,q)
   return {...e,d:len(a,q),at:mm(len(e.a,a))}
  }).sort((a,b)=>a.d-b.d)
  const {edge,at,d}=rows[0]
  if(d>p.thickness*.5+.65){tip('Click closer to the wall.',true);return}
  if(k==='erase'){
   const a=p.openings.map((j,i)=>({...j,i})).filter(j=>j.edge===edge).sort((j,l)=>Math.abs(j.at-at)-Math.abs(l.at-at))[0]
   if(!a||Math.abs(a.at-at)>a.width*.5+.47){tip('Click closer to an opening.',true);return}
   return run({op:'edit',id:o.id,patch:{openings:p.openings.filter((_,i)=>i!==a.i)}})
  }
  const light=k==='window'||k==='round',height=light?.79:Math.min(2.139,p.height-.168),width=light?.79:1.04
  const sill=light?Math.max(.09,Math.min(p.height-height-.21,1.1)):0
  u.slot=p.openings.length
  return run({op:'opening',id:o.id,opening:{edge,kind:k,at,height,width,sill}})
 }
 const release=e=>{
  canvas.hasPointerCapture(e.pointerId)&&canvas.releasePointerCapture(e.pointerId)
  label(null,'');turnHot=false;s.controls.enabled=true;press=null;contact=null;hover=null;hot=-1
 }
 function up(e){
  if(!press||press.id!==e.pointerId)return
  const xy=mouse(e),a=press
  release(e)
  if(!onCanvas(xy)){if(a.preview||a.stroke)complete();else overlay();return}
  const o=a.o
  if(a.what==='placeEye'){
   if(!a.v||!s.walk.free(...a.v)){tip('Choose an empty spot on the terrain.',true,1600);return}
   const end=s.groundAt(...xy,0),o=find()
   const target=end&&len(a.xy,xy)>6?end:o&&len(a.v,[o.x,o.z])>.2?[o.x,o.z]:[a.v[0],a.v[1]-5]
   u.where=false;s.swap('stand')
   s.walk.stand(...a.v,...target);canvas.focus({preventScroll:true});overlay();return
  }
  if(a.what==='breach'){
   overlay()
   if(u.damageKind==='erase'){
    const end=s.markAt(...xy,a.pos,a.n)
    if(end)across(a,end,xy)
   }
   if(!a.trail.length)return
   u.selected=o.id
   const cmd={op:'damage',id:o.id,kind:u.damageKind,radius:u.damageRadius,force:u.force,trail:a.trail}
   return run(cmd).then(ok=>{if(ok&&cmd.kind==='push')s.tumble?.(o.id)})
  }
  if(a.what==='opening')return addOpening(xy)
  if(a.what==='stroke'){
   if(!a.stroke.points.length)a.stroke.points.push([...a.v,0,1])
   return run({op:'brush',...a.stroke})
  }
  if(a.what==='none')choose(null)
  if(a.what==='move'&&a.preview)return run({op:'move',id:o.id,x:a.preview.x,z:a.preview.z})
  if(a.what==='vertex'&&a.preview){
   const points=a.preview.plan.points
   return run({op:'vertex',id:o.id,points,adaptRoof:true}).then(ok=>{
    if(ok&&find()?.plan.roof!==o.plan.roof)tip('Roof adjusted to the new footprint.')
   })
  }
  if(a.what==='turn'&&a.preview)return run({op:'move',id:o.id,yaw:a.preview.yaw})
  if(a.what==='slide'&&a.preview)return run({op:'edit',id:o.id,patch:{openings:a.preview.plan.openings}})
  if(a.what==='new'){
   if(u.draw==='poly'){
    if(polygon.length>2&&len(xy,screen(polygon[0]))<13)return finish()
    const time=Date.now()
    if(polygon.length&&len(a.v,polygon.at(-1))<.2&&time-snapLast<450)return finish()
    if(!polygon.length||!eq(polygon.at(-1),a.v))polygon.push(a.v)
    snapLast=time
   }else return place(a)
  }
  overlay()
 }
 function cancel(){const revert=press?.preview||press?.stroke;clear();if(revert)complete()}
 canvas.addEventListener('pointerdown',down,true)
 canvas.addEventListener('pointermove',move,true)
 canvas.addEventListener('pointerup',up,true)
 canvas.addEventListener('pointercancel',cancel,true)
 canvas.addEventListener('lostpointercapture',()=>{if(press)cancel()})
 canvas.addEventListener('pointerleave',()=>{if(!press){label(null,'');turnHot=false;hover=null;hot=-1;overlay()}})
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('dblclick',e=>{if(u.tool==='select'&&!u.opening&&find()&&s.pick(...mouse(e)))s.selectedCamera(find())})
 const names={house:'fachhaus',wall:'flussmauer',well:'well'}
 for(const el of document.querySelectorAll('nav button[data-tool]')){
  if(!names[el.dataset.tool])continue
  let drag
  el.addEventListener('pointerdown',e=>{
   if(e.button===0&&!busy()){
    el.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,from:mouse(e)}
   }
  })
  el.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return
   const xy=mouse(e)
   if(!drag.on&&onCanvas(xy)&&len(xy,drag.from)>9){
    resetTool(el.dataset.tool,false);drag.on=true
   }
   if(drag.on){
    hover=snap(s.groundAt(...xy));overlay()
   }
  })
  el.addEventListener('pointercancel',()=>{drag=null;hover=null;overlay()})
  el.addEventListener('pointerup',e=>{
   if(drag?.id!==e.pointerId)return
   if(drag.on&&hover&&onCanvas(mouse(e))){
    e.preventDefault()
    el.dataset.dropped='1';setTimeout(()=>delete el.dataset.dropped,120)
    place({v:hover})
   }
   drag=null;hover=null;overlay()
  })
 }
 return {draw,clear,cancel,finish,back:()=>{if(!polygon.length)return false;polygon.pop();overlay();return true}}
}
