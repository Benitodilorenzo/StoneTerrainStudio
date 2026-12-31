// A mask is a square raster of normalized coordinates. It scales to the
// physical extents of the specified elevation, independent of display DPI.
const S=192
const $=id=>document.getElementById(id)
export function contours(regenerate){
 const board=$('board'),ctx=board.getContext('2d',{willReadFrequently:true})
 let page=0,pen='area',stroke,backing
 const sheets=[],history=[]
 for(let i=0;i<3;i++){
  const c=document.createElement('canvas');c.width=c.height=S;sheets.push(c)
 }
 function preview(){
  ctx.clearRect(0,0,board.width,board.height)
  ctx.drawImage(sheets[page],0,0,board.width,board.height)
 }
 const edit=()=>sheets[page].getContext('2d',{willReadFrequently:true})
 function select(i){
  page=i
  for(const b of document.querySelectorAll('[data-side]')){
   const k=+b.dataset.side;b.setAttribute('aria-pressed',String(k===page))
   b.textContent=['Front','Right','Top'][k]+(get(k)?' •':'')
  }
  preview()
 }
 function remember(){
  history.push([page,edit().getImageData(0,0,S,S)])
  if(history.length>28)history.shift()
 }
 function get(i){
  const px=sheets[i].getContext('2d',{willReadFrequently:true}).getImageData(0,0,S,S).data
  const values=Uint8Array.from({length:S*S},(_,k)=>px[k*4+3]>106?1:0)
  return values.some(v=>v)?values:null
 }
 function set(k,values){
  const m=sheets[k].getContext('2d',{willReadFrequently:true}),img=m.createImageData(S,S)
  if(values){
   if(values.length!==S*S)throw Error('Invalid mask format')
   for(let j=0;j<values.length;j++)if(values[j])img.data.set([225,195,139,255],j*4)
  }
  m.putImageData(img,0,0)
 }
 function finish(){select(page);regenerate()}
 function path(p){
  const b=board.getBoundingClientRect()
  return [(p.clientX-b.left)/b.width*S,(p.clientY-b.top)/b.height*S]
 }
 function line(e){
  const a=edit(),q=path(e);stroke.push(q)
  if(pen==='area')a.putImageData(backing,0,0)
  a.save();a.fillStyle=a.strokeStyle='#e1c38b';a.lineCap=a.lineJoin='round'
  a.beginPath()
  if(pen==='area'){
   a.lineWidth=2
   stroke.forEach(([x,y])=>a.lineTo(x,y));a.closePath();a.fill();a.stroke()
  }else{
   if(pen==='erase')a.globalCompositeOperation='destination-out'
   a.lineWidth=e.pointerType==='pen'?Math.max(3,29*e.pressure):16
   const prev=stroke.at(-2)||q
   a.moveTo(prev[0]-.01,prev[1]);a.lineTo(...q);a.stroke()
  }
  a.restore();preview()
 }
 board.onpointerdown=e=>{
  if(e.button!==0)return
  board.setPointerCapture(e.pointerId);remember()
  if(pen==='area')edit().clearRect(0,0,S,S)
  backing=edit().getImageData(0,0,S,S)
  stroke=[];line(e)
 }
 board.onpointermove=e=>{if(stroke)line(e)}
 board.onpointerup=e=>{
  if(!stroke)return
  if(pen==='area'&&stroke.length<3)edit().putImageData(history.pop()[1],0,0)
  stroke=null;finish()
 }
 board.onpointercancel=()=>{if(stroke){edit().putImageData(history.pop()[1],0,0);stroke=null;preview()}}
 for(const b of document.querySelectorAll('[data-side]'))b.onclick=()=>select(+b.dataset.side)
 for(const b of document.querySelectorAll('[data-pen]'))b.onclick=()=>{
  pen=b.dataset.pen;for(const btn of document.querySelectorAll('[data-pen]'))btn.setAttribute('aria-pressed',String(btn===b))
 }
 document.querySelector('[data-pen]').click()
 $('empty').onclick=()=>{remember();set(page,null);finish()}
 $('undo').onclick=()=>{if(history.length){const [k,image]=history.pop();page=k;edit().putImageData(image,0,0);finish()}}
 const fromImage=async (i,file,invert=false)=>{
  const bitmap=await createImageBitmap(file)
  const tmp=document.createElement('canvas');tmp.width=tmp.height=S
  const t=tmp.getContext('2d');t.drawImage(bitmap,0,0,S,S);bitmap.close()
  const src=t.getImageData(0,0,S,S).data
  const alpha=src.some((v,i)=>i%4===3&&v<105)
  const m=Uint8Array.from({length:S*S},(_,k)=>{
   const j=k*4
   const l=alpha?src[j+3]:.213*src[j]+.715*src[j+1]+.072*src[j+2]
   return Number(invert&&!alpha?l<128:l>=128)
  })
  if(!m.some(x=>x))throw Error('Empty mask. Use a light shape or a transparent background.')
  page=i;remember();set(i,m);select(i)
 }
 $('mask').onclick=()=>$('picture').click()
 $('picture').onchange=async e=>{
  if(!e.target.files.length)return
  try{await fromImage(page,e.target.files[0],$('negative').checked);finish()}
  catch(err){$('state').hidden=false;$('state').textContent=err.message}finally{e.target.value=''}
 }
 const a=edit()
 a.fillStyle='#dfc18d';a.beginPath()
 for(const [x,y] of [[8,163],[21,96],[43,86],[65,31],[100,15],[151,22],[174,52],[185,165],[145,176],[133,107],[104,83],[71,112],[58,175],[29,181]])a.lineTo(x,y)
 a.closePath();a.fill();select(0)
 return {get:()=>sheets.map((_,k)=>get(k)),fromImage,
  pack:()=>sheets.map((_,k)=>{const a=get(k);return a?btoa(String.fromCharCode(...a)):null}),
  restore:data=>{for(let k=0;k<3;k++)set(k,data[k]?Uint8Array.from(atob(data[k]),x=>x.charCodeAt(0)):null);history.length=0;select(0)}}
}
