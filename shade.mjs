import * as T from 'three/webgpu'
// Studio floor only. Project the same supports once after light/shape changes.
// The soft silhouette survives every LOD change, including the two impostors.
export function footShadow(){
 const map=document.createElement('canvas'),s=map.width=map.height=384
 const ctx=map.getContext('2d')
 const tex=new T.CanvasTexture(map)
 const mat=new T.MeshBasicMaterial({map:tex,color:0x111610,transparent:true,opacity:.35,depthWrite:false})
 const plane=new T.Mesh(new T.PlaneGeometry(1,1),mat)
 plane.rotation.x=-Math.PI*.5;plane.renderOrder=-2
 let meshRef,last
 function set(g,sun){
  const key=sun.toArray().join()
  if(meshRef===g&&last===key)return
  meshRef=g;last=key
  const p=g.positions,dx=sun.x/Math.max(.16,sun.y),dz=sun.z/Math.max(.16,sun.y)
  const {width,depth,height}=g.cfg
  const x0=-dx*height/2,z0=-dz*height/2
  const w=(width+Math.abs(dx*height))*1.36,l=(depth+Math.abs(dz*height))*1.36
  plane.scale.set(w,l,1);plane.position.set(x0,0,z0)
  const points=[]
  for(let i=0;i<p.length;i+=48){
   points.push([s*(.5+(p[i]-dx*p[i+1]-x0)/w),s*(.5+(p[i+2]-dz*p[i+1]-z0)/l)])
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  function side(points){
   const h=[]
   for(const a of points){
    while(h.length>1&&turn(h[h.length-2],h[h.length-1],a)<=0)h.pop()
    h.push(a)
   }
   h.pop();return h
  }
  const hull=side(points).concat(side(points.reverse()))
  ctx.clearRect(0,0,s,s);ctx.filter='blur(12px)';ctx.fillStyle='#fff'
  ctx.beginPath();for(const [x,y] of hull)ctx.lineTo(x,y)
  ctx.closePath();ctx.fill();tex.needsUpdate=true
 }
 return {plane,set}
}
