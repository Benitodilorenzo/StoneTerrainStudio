import {bankShape} from './anschutt.mjs'
import {clamp} from './reliefraum.mjs'

// A standing viewer has an eye and a heading, not an orbit radius.
// Cast near the body as well as against the terrain so a wheel cannot
// cross a stone wall, but a normal doorway or a new breach stays walkable.
export function walker({canvas,eye,controls,mode,layout,sample,paint,blocked}){
 let shapes=[],last=null,drag=null,eyeHeight=1.62
 function free(x,z){
  const scene=layout()
  if(!scene)return false
  if(last!==scene){
   last=scene;shapes=scene.items.map(o=>({o,shape:bankShape(o)}))
  }
  if(Math.max(Math.abs(x),Math.abs(z))>scene.ground.size/2-.095)return false
  for(const {o,shape} of shapes){
   const q=shape.nearest(x,z)
   if(!q||q.dist>q.r+.146&&(!q.inside||o.plan.kind!=='well'&&!o.plan.recipe))continue
   if(o.plan.kind==='well'||o.plan.recipe)return false
   const edge=shape.edges[q.edge]
   if(!edge)return false
   const t=(q.x-edge.x)*edge.dx+(q.z-edge.z)*edge.dz
   if(!edge.cuts.some(h=>Math.abs(h.at-t)<h.width*.5-.148&&h.sill<.148&&h.height>eyeHeight+.06))return false
  }
  return true
 }
 const refresh=()=>{controls.update();paint()}
 const align=()=>{
  const delta=sample(eye.position.x,eye.position.z).height+eyeHeight-eye.position.y
  eye.position.y+=delta;controls.target.y+=delta
 }
 function sight(){
  const q=controls.target.clone().sub(eye.position)
  const d=q.length()||1
  return {yaw:Math.atan2(q.x,-q.z),pitch:Math.asin(clamp(q.y/d,-1,1)),d}
 }
 const look=(yaw,pitch=0,d=4)=>{
  const t=clamp(pitch,-1.15,1.15),s=d*Math.cos(t)
  controls.target.set(s*Math.sin(yaw),d*Math.sin(t),-s*Math.cos(yaw)).add(eye.position)
  refresh()
 }
 function stand(x,z,a,b){
  if(!free(x,z))return false
  eye.position.set(x,sample(x,z).height+eyeHeight,z)
  look(Math.atan2(a-x,z-b),.041,Math.max(1.7,Math.hypot(a-x,b-z)))
  return true
 }
 function step(fwd,side){
  const {yaw}=sight()
  const n=Math.max(1,Math.ceil(Math.hypot(fwd,side)/.084))
  const dx=(Math.sin(yaw)*fwd+Math.cos(yaw)*side)/n,dz=(-Math.cos(yaw)*fwd+Math.sin(yaw)*side)/n
  for(let i=0;i<n;i++){
   const x=eye.position.x+dx,z=eye.position.z+dz
   if(!free(x,z)||Math.abs(sample(x,z).height+eyeHeight-eye.position.y)>.25)break
   eye.position.x=x;eye.position.z=z
   controls.target.x+=dx;controls.target.z+=dz
   align()
  }
  refresh()
 }
 const enabled=()=>mode()==='stand'&&!blocked()
 canvas.addEventListener('pointerdown',e=>{
  if(!enabled()||e.button!==2)return
  e.preventDefault();e.stopImmediatePropagation()
  canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,...sight()}
  canvas.style.cursor='grabbing'
 },true)
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==drag?.id||!enabled())return
  e.stopImmediatePropagation()
  const f=1.95/Math.max(310,canvas.clientHeight)
  look(drag.yaw+f*(e.clientX-drag.x),drag.pitch-f*(e.clientY-drag.y),drag.d)
 },true)
 const release=e=>{
  if(drag?.id!==e.pointerId)return
  drag=null;canvas.style.cursor=''
  if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
 }
 for(const evt of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(evt,release,true)
 canvas.addEventListener('wheel',e=>{
  if(!enabled())return
  e.preventDefault();e.stopImmediatePropagation()
  const t=clamp(e.deltaY*(e.deltaMode?.059:.0046),-.92,.92)
  step(e.shiftKey?0:-t,e.shiftKey?t:0)
 },{capture:true,passive:false})
 canvas.addEventListener('keydown',e=>{
  if(!enabled()||e.ctrlKey||e.altKey||e.metaKey)return
  const d=e.shiftKey?.56:.19
  const v=({w:[d,0],a:[0,-d],s:[-d,0],d:[0,d],arrowup:[d,0],arrowdown:[-d,0],arrowright:[0,d],arrowleft:[0,-d]})[e.key.toLowerCase()]
  if(v){e.preventDefault();step(...v)}
 })
 return {free,stand,align,step,sight,
  height:h=>{eyeHeight=clamp(h,.72,2.4);if(mode()==='stand'){align();refresh()}},
  state:()=>({at:eye.position.toArray(),height:eyeHeight,...sight()})}
}
