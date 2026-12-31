import shell from './index.html'
import {title,template} from './hofplan.mjs'
import {sourcePlan,preset,study,terrainObject} from './naturplan.mjs'
import {$,esc} from './bau-ui.mjs'

// A detail view shares the existing read-only asset payload. Only one detail
// renderer lives at a time. Neither data nor filenames are interpolated as code.
const script=$('fels-application')?.textContent
export function workshop({model,selected,place,focus,apply,busy,tip}){
 const dialog=$('studio'),back=$('leave'),take=$('accept'),msg=$('studioMsg')
 const scene=$('objects'),search=$('objectQuery')
 let frame,watch,editing,confirm=false,original,working=false
 const category={rock:'Rock',wall:'Wall',well:'Well',cliff:'Escarpment',study:'Masonry',draw:'Freeform',house:'House'}
 function filter(){
  const q=search.value.toLocaleLowerCase('en').trim(),current=selected()?.id
  const rows=model().items.filter(o=>[o.name,title(o.plan),category[o.plan.kind],o.id].join(' ').toLocaleLowerCase('en').includes(q))
  $('objectList').innerHTML=rows.map(o=>'<button data-pick="'+o.id+'" aria-current="'+(o.id===current)+'"><span>'+esc(o.name)+'</span><small>'+esc(category[o.plan.kind]||'Object')+'</small></button>').join('')||
   '<p>'+(model().items.length?'No object found.':'The scene is empty.')+'</p>'
 }
 search.oninput=filter
 search.onkeydown=e=>{if(e.key==='Enter')$('objectList').querySelector('button')?.click()}
 $('objectList').onclick=e=>{
  const id=e.target.closest('[data-pick]')?.dataset.pick
  if(!id)return
  scene.close();focus(id)
 }
 $('exitObjects').onclick=()=>scene.close()
 $('sceneList').onclick=()=>{if(!busy()){search.value='';filter();scene.showModal();search.focus()}}
 const status=()=>frame?.contentDocument?.body?.dataset.ready
 const handle=()=>frame?.contentWindow?.landschaft||frame?.contentWindow?.lab
 const snapshot=()=>structuredClone(handle().snapshot())
 function close(){
  watch?.disconnect();watch=null;dialog.close();frame?.remove();frame=null
  window.felsSource=null;original=null;editing=null
 }
 function leave(){
  if(working)return
  if(!confirm&&original&&(status()!=='yes'||JSON.stringify(snapshot())!==original)){
   confirm=true;back.textContent='Discard';msg.textContent='Discard this draft? Select Apply to keep the edit in your scene.'
   return
  }
  close()
 }
 back.onclick=leave
 dialog.oncancel=e=>{e.preventDefault();leave()}
 take.onclick=async()=>{
  if(working||status()!=='yes')return
  take.disabled=back.disabled=working=true
  try{
   const value=snapshot()
   if(value.batch)throw Error('The 100-wall preview is a performance test. Disable it before placing.')
   if((value.mode==='ground')!==(editing.kind==='soil'))throw Error('This recipe belongs to another tool. Use Open on the site.')
   msg.textContent='Applying changes …'
   if(editing.kind==='soil'){
    if(value.relief===1.8&&model().ground.relief>1.8)await apply(value,null,true)
    else await apply(value)
   }
   else{
    const old=editing.plan,scale=old?.recipe?.style===value.style?old?.scale:value.mode==='cliff'&&value.style!=='coast'?.48:undefined
    const plan=terrainObject(value,old?.sink,scale)
    if(editing.id)await apply(plan,editing.id)
    else place(plan)
   }
   close()
  }catch(e){msg.textContent=e.message;take.disabled=status()!=='yes'}
  finally{working=false;back.disabled=false}
 }
 function open(plan,id){
  if(busy()||frame)return
  const soil=!plan,data=model()
  const value=soil?{...study('ground',data.ground.style),...data.ground,relief:Math.min(data.ground.relief,1.8)}:sourcePlan(plan)
  const mode=value.mode||'rock'
  editing={plan,id,kind:soil?'soil':'item'}
  original=null;confirm=false;back.textContent='← Back'
  $('workTitle').textContent=soil?'Ground profile':title(plan)
  $('editName').textContent=soil?'8 × 8 m sample at site center · Existing brush strokes preserved':id?'Editing “'+data.name+'”':'Preset for “'+data.name+'”'
  take.disabled=true;take.textContent=soil||id?'Apply':'Place'
  msg.textContent='Opening workshop …'
  frame=document.createElement('iframe')
  frame.title='Workshop · '+$('workTitle').textContent
  const local=frame
  frame.onload=()=>{
   if(local!==frame||!local.contentDocument?.body)return
   const win=local.contentWindow
   function refresh(){
    if(local!==frame||working)return
    const ok=status()==='yes'&&!!handle()
    take.disabled=!ok
    if(ok&&!original)original=JSON.stringify(snapshot())
    if(status()==='error')msg.textContent='Could not build preview. Check the settings or return to the site.'
    else if(!confirm)msg.textContent=ok?'':'Building preview …'
   }
   watch?.disconnect();watch=new MutationObserver(refresh)
   watch.observe(local.contentDocument.body,{attributes:true,attributeFilter:['data-ready']})
   win.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.defaultPrevented)return
    if(win.document.body.matches('.focus,.clean')){e.preventDefault();e.stopPropagation();win.document.getElementById('full').click();return}
    e.preventDefault();leave()
   },true)
   win.addEventListener('input',()=>{if(confirm){confirm=false;back.textContent='← Back';msg.textContent=''}})
   refresh()
  }
  window.felsSource={media,draft:structuredClone({mode,value})}
  frame.srcdoc=shell.replace('<!--BOOT-->',()=>'<script>const media=parent.felsSource.media;window.felsDraft=parent.felsSource.draft</script><script id="fels-application">'+script+'</script>')
  dialog.append(frame);dialog.showModal()
 }
 return {open,choose(key){
  try{
   if(key==='ground')return open(null)
   if(['house','wall'].includes(key)){
    const plan=template(key==='house'?'fachhaus':'flussmauer')
    if(key==='house')plan.covering='thatch'
    return open(plan)
   }
   const p=preset(key)
   if(key==='free')return open(p)
   place(p,key)
  }catch(e){tip(e.message,true)}
 }}
}
