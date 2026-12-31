import * as T from 'three/webgpu'
import {texture,positionLocal,vec2,vec3,mix,normalLocal,transformNormalToView} from 'three/tsl'
import {scan} from './naturlicht.mjs'
import {noise,smooth,clamp} from './reliefraum.mjs'

// A portable three-channel footprint in metres. Only at build time.
// R: wall contact, G: worn approach or passage, B: moss and herb belt.
// The grade is evaluated in the unprojected plan even for concave homes.
export function footprint(plan,X,Z,res=448){
 const {spec:c,edges,center}=plan,R=c.thickness*.5
 const g=new Uint8Array(res*res*4),N=noise(c.seed+146)
 const doors=edges.flatMap(e=>e.holes.filter(h=>h.sill<.245).map(h=>({e,h})))
 for(let j=0;j<res;j++)for(let i=0;i<res;i++){
  const x=(i+.5-res/2)*X/res+center[0],z=(j+.5-res/2)*Z/res+center[1],idx=(i+j*res)*4
  let d=99,path=0,inside=false
  for(const e of edges){
   if((e.a[1]>z)!==(e.b[1]>z)&&x<e.a[0]+(z-e.a[1])*(e.b[0]-e.a[0])/(e.b[1]-e.a[1]))inside=!inside
   const u=x-e.a[0],v=z-e.a[1],k=clamp(u*e.unit[0]+v*e.unit[1],0,e.length)
   const D=Math.sqrt((u-k*e.unit[0])**2+(v-k*e.unit[1])**2)-R
   if(D<d&&!e.holes.some(h=>h.sill<.245&&Math.abs(k-e.length*.5-h.mid)<h.r-.027))d=D
  }
  for(const {e,h} of doors){
   const u=x-e.a[0],v=z-e.a[1],k=u*e.unit[0]+v*e.unit[1]-e.length*.5-h.mid
   const r=(v*e.unit[0]-u*e.unit[1])*e.out
   const t=Math.abs(k+Math.sin(r*1.73)*.085+r*.096)
   path=Math.max(path,(1-smooth(h.r*.43,h.r*1.48,t))*(1-smooth(.2,4.2,Math.abs(r))))
  }
  const cover=(c.kind==='house'&&inside?.093:1)*c.life
  const wet=N(.93*x,1.4*z),s=.058*N(x*5.2,z*4.2)
  g[idx]=255*clamp((1-smooth(.003,.39,d+s*.24))*.62+(1-smooth(.0,.926,d+s))*.38)
  g[idx+1]=255*path
  g[idx+2]=255*clamp(cover*(.8+.41*wet+.22*N(x*3.1,z*3))*(1-smooth(.455,1.82,d+s))*(1-path))
  g[idx+3]=255
 }
 return {data:g,res,X,Z,center}
}
export async function groundContact(mesh,plan,x,z){
 const {data,res}=footprint(plan,x,z)
 const map=new T.DataTexture(data,res,res,T.RGBAFormat)
 map.minFilter=T.LinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
 const mat=mesh.material
 mat.userData.own=[...mat.userData.own||[],map]
 const [A,N]=await Promise.all([scan('sparse_grass'),scan('sparse_grass','nor_gl')])
 const q=positionLocal.xz,mask=texture(map,q.div(vec2(x,z)).add(.5))
 const UV=q.mul(vec2(.496,-.496)),grass=texture(A,UV).rgb
 const n=texture(N,UV).xy.mul(2).sub(1),m=texture(A,UV.mul(3.13)).g
 const cover=mask.b.add(m.mul(.63)).add(grass.r.mul(.47)).smoothstep(.334,.92)
 const shadow=mask.r.mul(-.69).add(1)
 const tone=mat.colorNode.mul(vec3(1.05,.976,.824)).mul(mask.g.mul(.238).add(1))
 mat.colorNode=mix(tone,grass.mul(vec3(.842,.982,.562)),cover).mul(shadow)
 mat.aoNode=mat.aoNode.mul(shadow)
 mat.normalNode=mix(mat.normalNode,transformNormalToView(normalLocal.add(vec3(n.x,0,n.y.negate())).normalize()),cover).normalize()
}

