import {footprint,world,local,edgesOf,mm} from './hofplan.mjs'
// A horizontal section with the actual wall thickness and openings.
// Windows in plan are double lines, doors and arches show the swing clearance.
export function planInk(data,selection,preview,screen,snap){
 const px=Math.abs(screen([1,0])[0]-screen([0,0])[0]),cs=q=>screen(q).slice(0,2).join(' ')
 let out=''
 if(snap&&px>10){
  const half=.5*data.ground.size,n=Math.floor(half)
  out+='<g opacity=".224" stroke-width="1" stroke="#f1eedb">'
  for(let i=-n;i<=n;i++)out+='<path d="M'+cs([i,-half])+'L'+cs([i,half])+'M'+cs([-half,i])+'L'+cs([half,i])+'"/>'
  out+='</g>'
 }
 for(const source of data.items){
  const o=preview&&preview.id===source.id?preview:source,sel=o.id===selection,p=o.plan
  if(p.kind==='well'||p.recipe)continue
  const pts=footprint(p).map(q=>world(o,q))
  const scl=p.thickness*px
  if(p.kind==='house')out+='<polygon stroke="none" fill="#dccda6" fill-opacity=".72" points="'+pts.map(cs).join(',')+'"/>'
  let stone='',voids=''
  for(const e of edgesOf(p)){
   const F=(d,r=0)=>cs(world(o,[e.a[0]+(e.dx*d-e.dz*r)/e.length,e.a[1]+(e.dz*d+e.dx*r)/e.length]))
   const holes=p.openings.filter(h=>h.edge===e.edge).sort((a,b)=>a.at-b.at)
   let x=0
   for(const h of holes){
    const l=h.at-h.width*.5,r=h.at+h.width*.5
    if(l>x)stone+='M'+F(x)+'L'+F(l)
    x=Math.max(r,x)
    if(h.kind==='window'||h.kind==='round'){
     voids+='<path stroke="#bce9e8" stroke-width="2.25" d="M'+F(l,.056)+'L'+F(r,.056)+'M'+F(l,-.056)+'L'+F(r,-.056)+'"/>'
    }else{
     voids+='<path stroke="#fcce79" stroke-width="1.85" d="M'+F(l)+'L'+F(l,h.width)+'A'+mm(px*h.width)+' '+mm(px*h.width)+' 0 0 0 '+F(r)+'"/>'
    }
   }
   if(e.length>x)stone+='M'+F(x)+'L'+F(e.length)
  }
  out+='<g stroke-linecap="butt"><path stroke="#151b17" stroke-width="'+(scl+3)+'" d="'+stone+'"/><path stroke="'+(sel?'#fee0a1':'#ded6bc')+'" stroke-width="'+Math.max(1,scl-1)+'" d="'+stone+'"/>'+voids+'</g>'
 }
 return out
}
export function visibleSides(o,cam){
 const q=local(o,cam.x,cam.z),edges=edgesOf(o.plan)
 const sign=Math.sign(edges.reduce((s,e)=>s+e.a[0]*e.b[1]-e.a[1]*e.b[0],0))
 return edges.map(e=>sign*(e.dx*(q[1]-e.a[1])-e.dz*(q[0]-e.a[0]))<0)
}
