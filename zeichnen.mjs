import * as T from 'three/webgpu'
import {normalize,sampleHouse,sampleWall} from './bauplan.mjs'

const $=s=>document.getElementById(s)
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function project(p,a,b){
 const vx=b[0]-a[0],vz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/(vx*vx+vz*vz||1)))
 return {d:len(p,[a[0]+t*vx,a[1]+t*vz]),at:t*Math.hypot(vx,vz)}
}
function simplify(a,e){
 let j=0,d=e
 for(let k=1;k<a.length-1;k++){
  const gap=project(a[k],a[0],a.at(-1)).d
  if(gap>d){j=k;d=gap}
 }
 if(!j)return [a[0],a.at(-1)]
 return [...simplify(a.slice(0,j+1),e).slice(0,-1),...simplify(a.slice(j),e)]
}
export function drafts({apply,exportFile,eye,lab}){
 const board=$('plot'),ctx=board.getContext('2d'),layer=$('trace')
 let active=null,draft,span=16,center=[0,0],history=[],trace=false
 const note=s=>$('planMsg').textContent=s
 const L=board.width,H=board.height
 const toScreen=([x,z])=>[L*.5+(x-center[0])*L/span,H*.5+(z-center[1])*L/span]
 const pos=(e,b)=>{
  const rect=b.getBoundingClientRect(),u=(e.clientX-rect.left)/rect.width,v=(e.clientY-rect.top)/rect.height
  if(b===board)return [center[0]+(u-.5)*span,center[1]+(v-.5)*span*H/L]
  const ray=new T.Raycaster();ray.setFromCamera({x:u*2-1,y:1-v*2},eye)
  const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
  return hit&&hit.distanceTo(eye.position)<150?[hit.x,hit.z]:null
 }
 function paint(){
  ctx.fillStyle='#0f1916';ctx.fillRect(0,0,L,H)
  const tick=span>42?5:1
  ctx.lineWidth=1;ctx.strokeStyle='#293932'
  for(let i=0;i<2;i++){
   for(let j=Math.floor((center[i]-.5*span)/tick);j<=(center[i]+.5*span)/tick;j++){
    const x=toScreen([tick*j,tick*j])[i]
    ctx.beginPath();ctx.moveTo(i?0:x,i?x:0);ctx.lineTo(i?L:x,i?x:H);ctx.stroke()
   }
  }
  const points=draft.points,closed=draft.kind==='house'
  const draw=(c,project)=>{
   const p=points.map(project)
   if(!p.length)return
   c.beginPath();c.moveTo(...p[0])
   p.slice(1).forEach(v=>c.lineTo(...v));if(closed)c.closePath()
   c.fillStyle='#89b19924';if(closed)c.fill()
   c.lineWidth=c===ctx?Math.max(4,draft.thickness*L/span):4
   c.strokeStyle='#baab87';c.lineJoin='round';c.stroke()
   c.fillStyle='#f6d69b';c.font='20px Segoe UI';c.textAlign='center'
   for(let i=0;i<p.length;i++){
    const [x,y]=p[i],q=p[(i+1)%p.length]
    c.beginPath();c.arc(x,y,c===ctx?6:4,0,Math.PI*2);c.fill()
    if(c===ctx&&points[i][2]!=null)c.fillText(points[i][2].toFixed(2)+' m',x,y+25)
    if(c===ctx&&(i+1<p.length||closed))c.fillText(String(i),(x+q[0])/2,(y+q[1])/2-14)
   }
   for(const a of draft.openings||[]){
    const q=points[a.edge],r=points[(a.edge+1)%p.length];if(!r||!q)continue
    const l=len(q,r)||1,t=a.at/l
    const at=v=>project([q[0]+(r[0]-q[0])*v,q[1]+(r[1]-q[1])*v])
    c.strokeStyle=['arch','door'].includes(a.kind)?'#ef9656':'#57b8b2'
    c.beginPath();c.moveTo(...at(t-a.width*.5/l));c.lineTo(...at(t+a.width*.5/l));c.stroke()
   }
  }
  draw(ctx,toScreen)
  ctx.font='18px Segoe UI';ctx.textAlign='left';ctx.fillStyle='#a5bba8'
  ctx.fillText('Grid '+tick+' m',13,H-13)
  if(trace){
   layer.width=layer.clientWidth;layer.height=layer.clientHeight
   const c=layer.getContext('2d')
   const toView=([x,z])=>{const p=new T.Vector3(x,0,z).project(eye);return [(p.x+1)*layer.width*.5,(1-p.y)*layer.height*.5]}
   draw(c,toView)
  }
  $('outline').value=draft.kind;$('roof').value=draft.roof||'none'
  $('roof').disabled=!closed
  $('planUndo').disabled=!history.length
 }
 function flip(flag){
  trace=flag;layer.hidden=!flag
  $('inView').setAttribute('aria-pressed',String(flag));$('inView').textContent=flag?'Exit 3D':'Draw in 3D'
  if(flag){$('sketchTool').value='draw';note('Draw on the ground in 3D. Release to apply the plan.')}
  paint()
 }
 function remember(){history.push(structuredClone(draft));if(history.length>25)history.shift()}
 function show(spec,reset=true){
  draft=structuredClone(spec)
  if(reset){history=[];note('Move corners or draw a new outline.')}
  const p=normalize(spec)
  center=p.center;span=Math.max(16,p.span[0]*1.3,p.span[1]*2.05)
  flip(false)
 }
 function commit(){
  try{
   const valid=normalize(draft)
   draft=valid.spec
   note(valid.edges.length+' edges · '+valid.perimeter.toFixed(1)+' m · '+valid.spec.openings.length+' openings')
   apply(draft)
  }catch(e){if(history.length)draft=history.pop();note(e.message)}
  paint()
 }
 for(const b of [board,layer]){
  const snap=p=>p.map(x=>Math.round(x*4)/4)
  b.onpointerdown=e=>{
   if(e.button!==0||active)return
   const p=pos(e,b);if(!p){note('Tilt the camera down first.');return}
   remember()
   const tool=$('sketchTool').value
   const points=draft.points
   if(tool==='draw'||tool==='corner'||tool==='top'){
    let idx=points.map((a,i)=>[len(p,a),i]).sort((a,b)=>a[0]-b[0])[0]
    if(tool==='top'&&draft.kind==='house'&&draft.roof!=='none'){history.pop();note('For variable heights, choose an open roof or a wall.');return}
    if(tool!=='draw'&&(!idx||idx[0]>span*.063)){history.pop();note('Drag a gold point.');return}
    active={tool,idx:idx?.[1],points:[p],start:e.clientY,h:points[idx?.[1]]?.[2]??draft.height};b.setPointerCapture(e.pointerId)
    if(tool==='draw'){draft.points=[snap(p)];draft.openings=[];draft.roof='none';draft.crown='plain'}
   }else{
    const options=points.slice(0,draft.kind==='house'?points.length:points.length-1).map((a,edge)=>({edge,...project(p,a,points[(edge+1)%points.length])})).sort((a,b)=>a.d-b.d)
    if(!options.length||options[0].d>span*.071){history.pop();note('Tap a wall.');return}
    const {edge,at}=options[0]
    if(tool==='delete'){
     const target=draft.openings.filter(o=>o.edge===edge).sort((a,b)=>Math.abs(a.at-at)-Math.abs(b.at-at))[0]
     draft.openings=draft.openings.filter(o=>o!==target)
    }else draft.openings.push({edge,kind:tool,at:Math.round(at*20)/20,width:tool==='door'?1:tool==='arch'?1.5:.78})
    commit()
   }
   paint()
  }
  b.onpointermove=e=>{
   if(!active)return
   const p=pos(e,b);if(!p)return
   if(active.tool==='top'){
    const h=Math.min(8,Math.max(.58,Math.round((active.h+(active.start-e.clientY)/38)*20)*.05))
    draft.points[active.idx][2]=h;note('Corner '+active.idx+' · '+h.toFixed(2)+' m')
   }else if(active.tool==='corner'){
    const a=draft.points[active.idx];draft.points[active.idx]=[...snap(p),...a.slice(2)]
   }else if(len(active.points.at(-1),p)>.12){
    active.points.push(p)
    draft.points=active.points.map(x=>x.slice())
   }
   paint()
  }
  b.onpointerup=e=>{
   if(!active)return
   const a=active;active=null
   if(a.tool==='draw'){
    const P=pos(e,b)
    if(P)a.points.push(P)
    const q=simplify(a.points,.029*span).map(snap).filter((a,i,v)=>!i||len(a,v[i-1])>.53)
    if(draft.kind==='house'&&q.length>3&&len(q.at(-1),q[0])<span*.095)q.pop()
    if(q.length<2){draft=history.pop();note('Hold the pen down and draw the outline.');paint();return}
    draft.points=q;delete draft.openings
   }
   if(a.tool==='corner'&&draft.crown==='gable')draft.crown='plain'
   if(a.tool==='corner'&&['gable','hip'].includes(draft.roof))draft.roof='auto'
   if(trace)flip(false)
   commit()
  }
  b.onpointercancel=()=>{if(active){draft=history.pop();active=null;paint()}}
 }
 $('inView').onclick=()=>flip(!trace)
 $('outline').onchange=e=>{remember();draft.kind=e.target.value;if(draft.kind==='house')draft.coping=false;draft.roof='none';draft.crown='plain';delete draft.openings;commit()}
 $('roof').onchange=e=>{remember();draft.roof=e.target.value;if(draft.roof!=='none')draft.crown='plain';commit()}
 $('planUndo').onclick=()=>{if(history.length){draft=history.pop();commit()}}
 $('planHouse').onclick=()=>{remember();draft=structuredClone(sampleHouse);commit()}
 $('planWall').onclick=()=>{remember();draft=structuredClone(sampleWall);commit()}
 $('planSave').onclick=()=>{try{exportFile('Bauplan.json',new Blob([JSON.stringify(normalize(draft).spec,null,2)],{type:'application/json'}))}catch(e){note(e.message)}}
 return {show,hide:()=>{trace=false;layer.hidden=true},sync:plan=>{if(plan){draft=structuredClone(plan);paint()}},resize:()=>{if(trace)paint()}}
}
