import {topology} from './geolo/fragment.js'

// Every pair of children has exactly its parent's outline at the end of
// the interval. Chart edges share vertex IDs, including the cube corners.
const cache=new Map()
function hierarchy(n){
 if(cache.has(n))return cache.get(n)
 const sphere=topology(n),scale=n/2,side=n+1
 const key=([x,y,z])=>Math.round((x+1)*scale)+side*(Math.round((y+1)*scale)+side*Math.round((z+1)*scale))
 const ids=new Map(sphere.rays.map((ray,i)=>[key(ray),i]))
 const start=topology(n/16),order=start.rays.map(ray=>ids.get(key(ray)))
 const byId=new Map(order.map((v,i)=>[v,i]))
 const parents=[]
 const ray=v=>sphere.rays[order[v]]
 const lengthSq=(a,b)=>{const u=ray(a),v=ray(b);return (u[0]-v[0])**2+(u[1]-v[1])**2+(u[2]-v[2])**2}
 let list=[]
 for(let k=0;k<start.indices.length;k+=3){
  let [a,b,c]=start.indices.subarray(k,k+3)
  for(let turn=0;turn<2&&(lengthSq(a,b)<lengthSq(b,c)||lengthSq(a,b)<lengthSq(c,a));turn++) [a,b,c]=[b,c,a]
  list.push(a,b,c)
 }
 const steps=[{index:new Uint16Array(list),count:order.length,first:0}]
 for(let h=1;h<=8;h++){
  const first=order.length,next=[]
  for(let k=0;k<list.length;k+=3){
   const a=list[k],b=list[k+1],c=list[k+2],x=ray(a),y=ray(b)
   const id=ids.get(key(x.map((v,d)=>(v+y[d])/2)))
   if(id===undefined)throw Error('Missing split')
   let m=byId.get(id)
   if(m===undefined){
    m=order.length;order.push(id);byId.set(id,m)
    parents[m]=[a,b]
   }else if(m<first)throw Error('Invalid edge hierarchy')
   next.push(c,a,m,b,c,m)
  }
  list=next
  steps.push({index:new Uint16Array(list),count:order.length,first})
 }
 if(order.length!==sphere.rays.length)throw Error('Incomplete rock geometry')
 const value={order,steps,parents}
 cache.set(n,value)
 return value
}
export function organize(g,n){
 const H=hierarchy(n),step=g.compact?8:7
 const {count,index}=H.steps[step]
 const out={cfg:g.cfg,compact:g.compact,lod:g.lod,indices:index,step,n}
 for(const name of ['positions','base','normals','axis','field','bio']){
  const size=name==='bio'?4:3,input=g[name],data=new input.constructor(count*size)
  for(let k=0;k<count;k++){
   const j=H.order[k]
   for(let d=0;d<size;d++)data[k*size+d]=input[j*size+d]
  }
  out[name]=data
 }
 // Match the envelope of the retained geometry to the exact recipe once.
 // All coarser stages sample the same frame.
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 for(let j=0;j<count*3;j++){
  const d=j%3,p=out.positions[j]
  lo[d]=Math.min(lo[d],p);hi[d]=Math.max(hi[d],p)
 }
 const scale=[g.cfg.width,g.cfg.height,g.cfg.depth].map((v,d)=>v/(hi[d]-lo[d]))
 const offset=[-g.cfg.width/2,0,-g.cfg.depth/2].map((v,d)=>v-lo[d]*scale[d])
 const fit=data=>{for(let j=0;j<data.length;j++)data[j]=data[j]*scale[j%3]+offset[j%3]}
 fit(out.positions)
 if(!g.compact){
  fit(g.positions)
  // Temporary source for the material field. Only a fixed-size table is
  // kept after upload. The dense topology is never drawn.
  const {origin,negative,positive}=g.frame
  const transform=values=>values.map((v,d)=>v*scale[d])
  const o=transform(origin).map((v,d)=>v+offset[d])
  out.reference={...g,frame:{origin:o,negative:transform(negative),positive:transform(positive)}}
 }
 return out
}
export const meshSteps={fine:7,half:6,ridge:5,mid:4,shelf:3,low:2,far:1}
export function lower(g,lod){
 const step=(g.compact?{mid:6,far:4}:meshSteps)[lod]
 if(g.lod!=='near'||step===undefined||step>=g.step)throw Error('Missing base level')
 const {index,count}=hierarchy(g.n).steps[step]
 const out={cfg:g.cfg,compact:g.compact,lod,step,n:g.n,indices:index}
 for(const k of ['positions','base','normals','axis','field','bio'])out[k]=g[k].subarray(0,count*(k==='bio'?4:3))
 return out
}
export function destination(g){
 const h=hierarchy(g.n),{first,count}=h.steps[g.step],a=g.positions,b=a.slice()
 for(let j=first;j<count;j++){
  const [s,t]=h.parents[j]
  for(let d=0;d<3;d++)b[3*j+d]=(a[3*s+d]+a[3*t+d])*.5
 }
 return b
}
export function geometryBytes(g){
 return Object.values(g).reduce((a,v)=>a+(ArrayBuffer.isView(v)?v.byteLength:0),0)
}
export const levels=['macro',...Object.keys(meshSteps),'detail','depth','card']
export const names={macro:'Fine detail',fine:'Close shape',half:'Near',ridge:'Relief',mid:'Midrange',shelf:'Rock ridge',low:'Silhouette',far:'Far geometry',detail:'Near impostor',depth:'Depth image',card:'Far impostor'}
export const cuts=[1400,920,625,435,320,258,218,170,87,38]
export const projectedBudget=(px,metres)=>Math.min(px,3000/Math.max(.001,metres))
export function ease(t){const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
export function plan(px,metres=0){
 const size=projectedBudget(px,metres)
 let k=cuts.findIndex(c=>size>c)
 if(k===-1)k=cuts.length
 const from=levels[k],to=levels[k+1]
 if(!to||!k)return {from,size,t:0}
 const start=cuts[k]+(cuts[k-1]-cuts[k])*(from==='depth'?.42:from==='detail'?.47:.91)
 const t=ease((start-size)/(start-cuts[k]))
 return {from,to,size,t}
}
export const pick=(px,prev,metres=0)=>plan(px,metres).from

