import {exposedTimbers} from './schutt.mjs'
import {reedFace,ridgeRoll} from './reet.mjs'
import {courses,ridge} from './schindeln.mjs'
import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {groundContact} from './auflager.mjs'
import {stoneTrim} from './gewande.mjs'
import {flora} from './bewuchs.mjs'
import {normalize} from './bauplan.mjs'
import {stoneLayers} from './lagen.mjs'
import {wall,refine,faceAbscissa} from './mauer.mjs'
import {geometry,scan} from './naturlicht.mjs'
import {rng} from './reliefraum.mjs'
import {sections,attachLOD} from './abschnitte.mjs'

const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0)
const center=(p,y)=>vec(p[0],y,p[1])
function merge(items){
 const g=mergeGeometries(items)
 items.forEach(a=>a.dispose())
 return g
}
import {carpentry,oak} from './eichenholz.mjs'
import {framework,shutters} from './fachwerk.mjs'
export function woodwork(plan,far=false){
 const {spec:c,points,edges,center:mid}=plan
 const kit=carpentry(c),{timber,board:tile}=kit
 const frame=c.trim==='frame'
 const H=c.height,Z=c.thickness,reed=c.covering==='thatch',lay=reed?reedFace:courses
 for(const e of edges){
  const [u,v]=e.unit
  const at=(s,h,d=0)=>vec(e.a[0]+s*u-d*v,h,e.a[1]+s*v+d*u)
  if(c.kind==='house'&&c.roof!=='none'&&c.trim==='stone')timber(at(0,e.a[2]-.01),at(e.length,e.b[2]-.01),Z+.042,.146)
  if(frame)framework(plan,e,kit)
  shutters(c,e,kit)
  if(c.kind==='house'&&(frame||c.trim==='wood')){
   timber(at(0,e.a[2]-.16),at(e.length,e.b[2]-.16),Z+.14,.175)
   // A corner belongs to the outgoing edge. Both returns close on one stile.
   const z=e.out*(Z*.5-.032),corner=e.left*z,side=Math.min(.235,Z*.74)
   const leg=(lo,hi,w)=>timber(at(corner,lo,z),at(corner,hi,z),w,w,vec(u,0,v))
   const floor=frame?Math.min(.494,e.a[2]*.22):0
   leg(floor,e.a[2]-.07,side);leg(floor,floor+.158,side+.055);leg(e.a[2]-.267,e.a[2]-.063,side+.034)
  }
  if(c.trim==='stone')continue
  for(const h of e.holes){
   const x=h.mid+e.length*.5
   function frame(i,j,k,l,t=.135,extra=.16){timber(at(i,j),at(k,l),Z+extra,t)}
   if(!h.arch){
    frame(x-h.r-.175,h.cap+.038,x+h.r+.175,h.cap+.038,.172,.24)
    if(h.sill)frame(x-h.r-.095,h.sill,x+h.r+.095,h.sill,.136,.3)
   }else{
    const count=far?(h.round?12:9):(h.round?24:15)
    for(let i=0;i<count;i++){
     const a=i*(h.round?2:1)*Math.PI/count,b=(i+1)*(h.round?2:1)*Math.PI/count
     const rad=h.r+.037
     frame(x+rad*Math.cos(a),h.cap+rad*Math.sin(a),x+rad*Math.cos(b),h.cap+rad*Math.sin(b),.134,.2)
    }
   }
   if(!h.round)for(const d of [-1,1]){
    const s=x+d*(h.r+.015)
    timber(at(s,h.sill),at(s,h.cap+.03),.139,Z+.16,vec(u,0,v))
   }
  }
 }
 kit.zone('roof')
 const open=[]
 if(c.roof==='gable'){
  // Ridge along edge 0. Independent courses overlap like split shakes.
  const [a,b,d,f]=points.map(p=>center(p,H+.04+Z*c.rise/edges[1].length))
  const L=a.clone().lerp(f,.5).addScaledVector(up,c.rise),R=b.clone().lerp(d,.5).addScaledVector(up,c.rise)
  const along=R.clone().sub(L).normalize()
  for(const [x,y,top] of [[a,f,L],[b,d,R]]){
   const count=frame?0:far?6:Math.ceil(x.distanceTo(y)/(reed?.306:.21))
   for(let j=0;j<count;j++){
    const s=(j+.5)/count,p=x.clone().lerp(y,s)
    timber(p.clone().addScaledVector(up,-.16),p.clone().addScaledVector(up,c.rise*(1-Math.abs(2*s-1))-.071),.18,x.distanceTo(y)/count+.009)
   }
   for(const v of [x,y])timber(v.clone().addScaledVector(up,-.093),top.clone().addScaledVector(up,-.093),Z*.59,.145)
  }
  for(const [a0,b0] of [[a,b],[f,d]]){
   const D=a0.distanceTo(L),W=a0.distanceTo(b0),end=Z*.59+.23
   function point(x,y,h){return a0.clone().lerp(b0,x/W).addScaledVector(L.clone().sub(a0),y/D).addScaledVector(up,h)}
   lay(c,kit,c.seed+(a===a0?46:783),point(-end,-end,0),point(W+end,-end,0),point(W+end,D,0),point(-end,D,0),far)
   if(c.damage)open.push([point(-end,-end,0),point(W+end,-end,0),point(W+end,D,0),point(-end,D,0),c.seed+(a===a0?46:783)])
   if(reed)continue
   timber(point(-end,-end,-.102),point(W+end,-end,-.102),.135,.146)
   for(const x of [-end+.05,W+end-.05])timber(point(x,-end-.10,.026),point(x,D,.026),.188,.23)
  }
  const extend=Z*.59+.236
  const cap=reed?ridgeRoll:ridge
  cap(c,kit,L.clone().addScaledVector(along,-extend),R.clone().addScaledVector(along,extend),up.clone().cross(along),a.distanceTo(L)+extend)
 }else if(c.roof!=='none'){
  const high=center(mid,H+.19+c.rise),shape=points.map(p=>new T.Vector2(p[0],p[1]))
  const level=points.map(p=>center(p,H+.046))
  if(c.roof==='hip'){
   const ctr=level.reduce((s,v)=>s.add(v),vec(0,0,0)).divideScalar(points.length)
   high.x=ctr.x;high.z=ctr.z
   const radius=Math.min(...edges.map(e=>Math.abs((ctr.x-e.a[0])*e.unit[1]-(ctr.z-e.a[1])*e.unit[0])))
   const k=(Z*.5+.32)/Math.max(.45,radius)
   const pad=Z*.5/Math.max(.45,radius)
   high.y=H+c.rise+.085+pad*c.rise
   for(const v of level){
    v.sub(ctr).multiplyScalar(1+k).add(ctr)
    v.y=high.y-(1+k)*c.rise
   }
   for(const e of edges){
    const l=level[e.index],right=level[(e.index+1)%level.length]
    lay(c,kit,c.seed+e.index*761,l,right,high,high,far)
    if(c.damage)open.push([l,right,high,high,c.seed+e.index*761])
    if(reed)continue
    timber(l.clone().addScaledVector(up,.047),high.clone().addScaledVector(up,.073),.164,.152)
    timber(l.clone().addScaledVector(up,-.091),right.clone().addScaledVector(up,-.091),.128,.162)
   }
  }else for(const [a,b,d] of T.ShapeUtils.triangulateShape(shape,[])){
   tile(level[a],level[b],level[d],level[d],1,1)
  }
 }
 for(const q of open)exposedTimbers(c,kit,...q)
 return kit.finish()
}
export async function building(c,info,add,base){
 const plan=normalize({...c.plan,seed:c.seed,rock:c.rock,height:c.height,thickness:c.depth,rise:c.rise,...Object.fromEntries(['block','wear','moss','wet','life','light'].map(k=>[k,c[k]]))})
 const {points,edges,center:mid,span,maximum,perimeter,spec}=plan
 const cfg={...c,cover:spec.roof!=='none',bond:spec.bond,style:spec.kind==='house'?'house':'rubble',width:Math.max(7.6,Math.min(11,Math.max(...edges.map(e=>e.length))+.3)),height:maximum+.12,bend:0}
 const wood=woodwork(plan)
 cfg.rack=plan
 const map=await stoneLayers(cfg),mat=map.mat
 const stages=[[],[]]
 const boxSize=Math.max(...span,maximum*1.29,3.8)
 let distance=0
 for(const e of edges){
  const continuous=spec.bond==='river'||spec.trim==='frame'
  const opts={...cfg,continuous,width:e.length,height:Math.max(e.a[2],e.b[2],...e.profile||[]),tileW:cfg.width,tileH:cfg.height,offset:continuous?distance+e.length*.5:e.index*2.817,
   edge:e,budget:Math.max(260,Math.round(8450*e.length/perimeter))}
  distance+=e.length
  const shape=wall(opts)
  if(!shape.positions.length)continue
  const high=refine(opts,shape,map)
  for(const [i,t] of [high,shape].entries()){
   for(let j=0;j<t.uv.length;j+=2){
    if(i===1&&!t.edge[j/2]){
     const k=j/2*3
     t.uv[j]=faceAbscissa(opts,t.positions[k],t.positions[k+2])
    }
    t.uv[j]+=opts.offset
   }
   const g=geometry(t)
   if(spec.trim==='frame'){
    const n=g.attributes.normal
    const front=Float32Array.from({length:n.count},(_,k)=>(e.unit[0]*n.getZ(k)-e.unit[1]*n.getX(k))*e.out>.67?1:0)
    g.setAttribute('outside',new T.BufferAttribute(front,1))
   }
   stages[i].push(g)
  }
 }
 let lod
 if(stages[0].length){
  const shell=add(new T.Mesh(merge(stages[0]),mat),'Wall run',true)
  lod=await sections(shell,{size:2.9,limits:[2.65,5.1,10.2,22],axis:'xz',far:merge(stages[1])})
 }else{
  mat.dispose()
  if(!wood&&!spec.damage?.some(d=>d.kind==='push'))throw Error('This would remove the entire structure. Reduce the radius or delete the selection.')
 }
 const dress=await stoneTrim(plan,add)
 let beams
 if(wood){
  const m=await oak(spec)
  const detail=add(new T.Mesh(wood,m),'Timberwork',true)
  beams=await sections(detail,{size:3.71,axis:'xz',limits:[2.78,5.67,10,19]})
 }
 if(base){
 await base('earth',boxSize*2.4,boxSize*2.4,.01,.09)
 const site=info.root.children.find(x=>x.name==='Surroundings');site.position.set(mid[0],0,mid[1])
 const ground=site.geometry.getAttribute('position')
 for(let i=0;i<ground.count;i++)ground.setY(i,Math.max(.003,Math.min(.022,ground.getY(i))))
 site.geometry.computeVertexNormals()
 await groundContact(site,plan,boxSize*2.4,boxSize*2.4)
 }
 const rand=rng(c.seed+172),f=flora(c.seed+806)
 for(const e of edges){
  const [u,v]=e.unit,n=Math.round(Math.min(16,310/perimeter)*e.length*c.life)
  for(let i=0;i<n;i++){
   const t=rand()*e.length
   if(e.holes.some(h=>h.sill<.35&&Math.abs(t-e.length*.5-h.mid)<h.r+.39))continue
   const d=(spec.thickness*.5+.09+rand()**2*.56)*e.out
   const x=e.a[0]+u*t-v*d,z=e.a[1]+v*t+u*d,k=.48+.32*Math.sin(t*2.7+e.index)+.22*rand()
   if(rand()<.37*k)f.plant(x,.002,z,.083+.237*k)
   if(rand()<.24*k)f.flower(x,.004,z,.167+.21*k)
   for(let j=0;j<9;j++)f.blade(x+rand()*.16-.08,0,z+rand()*.16-.08,.0024+.0046*rand(),.055+k*.234*rand(),.14*(rand()-.5),.14*(rand()-.5),j%3===0?0x99923e:0x738136)
  }
 }
 const skirt=add(f.mesh(),'Wild herbs')
 const rise=['gable','hip'].includes(spec.roof)&&!(spec.trim==='frame'&&spec.roof==='gable')?c.rise:0
 info.target=[mid[0],(maximum+rise)*.46,mid[1]]
 info.eye=[.55,spec.roof==='none'?.39:.22,1];info.scale=Math.max(boxSize*1.075,(maximum+rise)*1.34)
 info.detail=edges[0].a.map((v,k)=>(v+edges[0].b[k])*.5)
 info.subtitle=edges.length+' edges · '+spec.openings.length+' openings · '+perimeter.toFixed(1)+' m'
 info.plan=spec
 attachLOD(info,[lod,beams,dress],[[skirt,17]])
}
