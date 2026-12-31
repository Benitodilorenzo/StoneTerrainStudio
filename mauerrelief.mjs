import * as T from 'three/webgpu'

// Vertices removed by a local wall cut sink into the next triangular face at
// their own masonry coordinate. UVs, the base bed, normals and weather maps
// are immutable. Never combine faces through the wall, a reveal or a corner.
export function bedTransitions(main,groups,orig){
 const {position,uv,baseStone,edgeType,normal}=main.attributes
 const ref=position.array.slice(),out=position.array,U=uv.array,B=baseStone.array,N=normal.array,R=edgeType.array
 const W=position.count,owners=new Int32Array(W).fill(-1)
 let bytes=ref.byteLength,forgot=0,affected=0
 const dot=(i,j)=>N[3*i]*N[3*j]+N[3*i+1]*N[3*j+1]+N[3*i+2]*N[3*j+2]
 for(let j=0;j<groups.length;j++){
  const a=groups[j]
  for(const i of a.indices[0]){
   if(owners[i]===-1)owners[i]=j
   else if(owners[i]!==j)owners[i]=-2
  }
  a.items=[j]
 }
 function mapping(j,layer){
  const [big,small]=groups[j].indices.slice(layer,layer+2)
  if(big.length===small.length)return null
  const remain=new Set(small),pts=[],diff=[]
  const bins=new Map(),scale=3.1,key=(u,v)=>u*8192+v
  for(let i=0;i<small.length;i+=3){
   const a=small[i],b=small[i+1],c=small[i+2]
   if(R[a]||R[b]||R[c])continue
   const x=U[2*a],y=U[2*a+1],u=U[2*b]-x,v=U[2*b+1]-y,m=U[2*c]-x,n=U[2*c+1]-y
   const det=u*n-v*m
   if(Math.abs(det)<1e-12)continue
   const h={a,b,c,x,y,u,v,m,n,det}
   const x1=Math.floor((x+Math.min(0,u,m))*scale),x2=Math.floor((x+Math.max(0,u,m))*scale)
   const z1=Math.floor((y+Math.min(0,v,n))*scale),z2=Math.floor((y+Math.max(0,v,n))*scale)
   for(let p=x1;p<=x2;p++)for(let q=z1;q<=z2;q++){
    const k=key(p,q)
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(h)
   }
  }
  for(const i of big){
   if(remain.has(i)||R[i]||owners[i]!==j)continue
   remain.add(i)
   const x0=U[2*i],y0=U[2*i+1],list=bins.get(key(Math.floor(x0*scale),Math.floor(y0*scale)))
   let valid=false
   if(list)for(const {a,b,c,x,y,u,v,m,n,det} of list){
    const t=((x0-x)*n-(y0-y)*m)/det,r=((y0-y)*u-(x0-x)*v)/det,s=1-t-r
    if(Math.min(t,r,s)<-.000012||dot(i,a)<.5)continue
    let eps=0
    for(let d=0;d<3;d++)eps+=(B[i*3+d]-B[3*a+d]*s-B[3*b+d]*t-B[3*c+d]*r)**2
    if(eps>.0025)continue
    pts.push(i)
    for(let d=0;d<3;d++)diff.push(ref[3*a+d]*s+ref[3*b+d]*t+ref[3*c+d]*r-ref[3*i+d])
    valid=true;break
   }
   if(!valid)forgot++
  }
  const ids=W<65536?new Uint16Array(pts):new Uint32Array(pts),delta=new Float32Array(diff)
  bytes+=ids.byteLength+delta.byteLength;affected+=ids.length
  return {ids,delta}
 }
 const data=groups.map((a,j)=>a.indices.slice(1).map((_,k)=>mapping(j,k)))
 const last=new Int8Array(groups.length).fill(-1)
 let start=W,end=0
 position.setUsage(T.DynamicDrawUsage)
 function set(entry,t){
  if(!entry)return
  const {ids,delta}=entry
  for(let i=0;i<ids.length;i++){
   const j=ids[i],at=3*j,r=i*3
   out[at]=ref[at]+t*delta[r]
   out[at+1]=ref[at+1]+t*delta[r+1]
   out[at+2]=ref[at+2]+t*delta[r+2]
   if(j<start)start=j
   if(j>=end)end=j+1
  }
 }
 function place(i,n,t){
  const was=last[i]
  if(was>=0&&was!==n)set(data[i][was],0)
  if(t>0||was===n)set(data[i][n],t)
  last[i]=t>0?n:-1
 }
 function flush(){
  if(end<=start)return
  position.clearUpdateRanges()
  position.addUpdateRange(3*start,3*(end-start));position.needsUpdate=true
  start=W;end=0
 }
 const restore=()=>{
  const g=new T.BufferGeometry()
  for(const [k,v] of Object.entries(main.attributes))g.setAttribute(k,k==='position'?new T.BufferAttribute(ref,3):v)
  return g.setIndex(orig)
 }
 return {place,flush,restore,bytes,affected,forgot}
}
