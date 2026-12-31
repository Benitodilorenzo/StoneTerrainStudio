// Damage is authored in local metres. Both renderers and the walker
// ask this file which parts of a wall survive. It has no Three dependency.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const mm=x=>Math.round(x*1000)/1000
const check=(v,lo,hi,label)=>{
 if(!Number.isFinite(v)||v<lo||v>hi)throw Error(label+' must be between '+lo+' and '+hi+'.')
 return mm(v)
}
export function scars(list){
 if(list==null)return []
 if(!Array.isArray(list)||list.length>96)throw Error('Each structure supports up to 96 separate strokes.')
 let n=0
 return list.map((s,i)=>{
  const kind=s?.kind??'erase'
  if(kind!=='erase'&&kind!=='push')throw Error('Choose erase or push for demolition.')
  const radius=check(s.radius??.65,.17,3.8,'Radius')
  const rows=s.trail??[s.at]
  if(!Array.isArray(rows)||!rows.length||rows.length>384||(n+=rows.length)>1536||kind==='push'&&rows.length!==1)
    throw Error('A push needs exactly one hit. Eraser strokes allow up to 384 points each and 1,536 per object.')
  const trail=rows.map(p=>{
   if(!Array.isArray(p)||p.length!==3)throw Error('Hit '+(i+1)+' in local meters [x, height, z].')
   return [check(p[0],-5010,5010,'X'),check(p[1],-2,18,'Hit height'),check(p[2],-5010,5010,'Z')]
  })
  return {kind,radius,trail,...kind==='push'?{force:check(s.force??.63,.02,1,'Force')}:{}}
 })
}
function join(spans){
 if(spans.length<2)return spans
 spans.sort((a,b)=>a[0]-b[0])
 let j=0
 for(let i=1;i<spans.length;i++){
  const t=spans[j],v=spans[i]
  if(v[0]>t[1]+.021)spans[++j]=v
  else t[1]=Math.max(t[1],v[1])
 }
 spans.length=j+1
 return spans
}
const jitter=(x,z,i)=>{
 const r=Math.sin(Math.floor(x*6.79+.41)*66.149+Math.floor(z*5.42)*178.636+i*1.8713)*952.19
 return r-Math.floor(r)-.5
}
const cache=new WeakMap()
export function fractureField(c){
 if(!c.damage?.length)return null
 if(cache.has(c))return cache.get(c)
 const strokes=[],band=c.thickness*.5,unit=clamp(c.block*.48,.111,.276)
 for(const [id,s] of c.damage.entries()){
  let last
  const push=s.kind==='push',r=s.radius,f=s.force||0
  for(const p of s.trail){
   const distance=last?Math.hypot(...p.map((x,j)=>x-last[j])):0
   const m=clamp(Math.ceil(distance/(r*.58)),1,44)
   for(let j=1;j<=m;j++){
    const [x,y,z]=j===m?p:p.map((x,k)=>last[k]+(x-last[k])*j/m)
    const w=push?r*(.57+f*.79):r
    // A lower impact takes away the footing. The crack fans out until
    // it reaches the next sound pier. Erasing leaves the lintel intact.
    const bottom=push?y-w*(.55+f*.63):y-w
    const fan=push?.26+f*.62:0
    const bound=w+(push?Math.min(3.9*f,(c.height+c.rise+1)*fan):0)+band+.42
    strokes.push({x,y,z,w,id,push,f,fan,bottom,bound})
    if(strokes.length>4096)throw Error('Points too far apart. Use shorter eraser strokes.')
   }
   last=p
  }
 }
 // Index wide jobs once rather than testing an entire recorded gesture
 // for each timbersample. Small jobs use a flat array with no grid.
 const grid=new Map(),cell=4
 const key=(x,z)=>Math.floor(x/cell)*40001+Math.floor(z/cell)
 if(strokes.length>16)for(const p of strokes){
  for(let ix=Math.floor((p.x-p.bound)/cell);ix<=Math.floor((p.x+p.bound)/cell);ix++)
  for(let iz=Math.floor((p.z-p.bound)/cell);iz<=Math.floor((p.z+p.bound)/cell);iz++){
   const k=ix*40001+iz
   if(!grid.has(k))grid.set(k,[])
   grid.get(k).push(p)
  }
 }
 const nearby=(x,z)=>grid.size?(grid.get(key(x,z))||[]):strokes
 function vertical(x,z,padding=0,rough=true){
  const out=[]
  for(const h of nearby(x,z)){
   const dx=x-h.x,dz=z-h.z
   if(Math.abs(dx)>h.bound||Math.abs(dz)>h.bound)continue
   const d=Math.max(0,Math.hypot(dx,dz)-padding)
   const f=rough?jitter(x,z,c.seed+h.id):0
   const w=h.w+unit*.29*f
   if(h.push){
    if(d>w+Math.min(3.9*h.f,(c.height+c.rise+1)*h.fan))continue
    const y=h.bottom+Math.max(0,d-w)/h.fan
    const q=Math.max(0,d-w*.36)
    const foot=y+q*.17+unit*f*1.46
    out.push([foot<.132?-.22:foot,24])
   }else if(d<w){
    const dh=Math.sqrt(w*w-d*d)
    out.push([h.y-dh+unit*f*.47,h.y+dh+unit*f*.36])
   }
  }
  return join(out)
 }
 const missing=(x,y,z,pad=0)=>vertical(x,z,pad).some(([a,b])=>y>=a&&y<=b)
 function wall(edge){
  const A=edge.a,U=edge.unit
  const along=h=>(h.x-A[0])*U[0]+(h.z-A[1])*U[1]
  const spans=join(strokes.flatMap(h=>{
   const t=along(h)
   const normal=(h.x-A[0])*U[1]-(h.z-A[1])*U[0]
   if(Math.abs(normal)>h.bound||t+h.bound<0||t-h.bound>edge.length)return []
   return [[t-h.bound,t+h.bound]]
  }))
  if(!spans.length)return null
  const steps=Math.max(.083,Math.min(unit,Math.min(...c.damage.map(v=>v.radius))*.51))
  const knots=[]
  for(const [low,high] of spans){
   for(let i=Math.max(1,Math.floor(low/steps));i<Math.min(high,edge.length)/steps;i++){
    const t=(i+.52*jitter(i,edge.index, c.seed+7))*steps
    if(t>.03&&t<edge.length-.03)knots.push(t)
   }
  }
  const slots=t=>vertical(A[0]+t*U[0],A[1]+t*U[1],band+.022)
  return {knots,slots}
 }
 const field={wall,vertical,missing,unit,strokes}
 cache.set(c,field)
 return field
}
// Subtract the union of open vertical intervals from solid sections.
// Each entry carries the heights on its two edges, including round arches.
export function carve(column,holes){
 let remains=column
 for(const [lo,hi] of holes){
  const next=[]
  for(const [a,b,d,e] of remains){
   const left=clamp(lo,a,e),right=clamp(lo,b,d),l=clamp(hi,a,e),r=clamp(hi,b,d)
   if(Math.max(left-a,right-b)>.0001)next.push([a,b,right,left])
   if(Math.max(e-l,d-r)>.0001)next.push([l,r,d,e])
  }
  remains=next
 }
 return remains
}
export function reveals(left,right,cap){
 const stops=[...new Set([...left.flat(),...right.flat()])].sort((a,b)=>a-b)
 const solid=(list,y)=>list.some(([a,b])=>a<y&&y<b)
 for(let i=1;i<stops.length;i++){
  const lo=stops[i-1],hi=stops[i],mid=(lo+hi)*.5
  if(hi-lo<.0002)continue
  const a=solid(left,mid),b=solid(right,mid)
  if(a!==b)cap(lo,hi,a?1:-1)
 }
}
