import * as T from 'three/webgpu'
import {vec2,vec3,float,mix,positionLocal,texture,transformNormalToView} from 'three/tsl'
import {noise,smooth,clamp} from './reliefraum.mjs'
import {scan} from './naturlicht.mjs'

// Cut the actual triangle mesh at mean water level. Unlike a circular
// radius per rock, this traces slabs, notches and basalt columns as well.
export function breakers(c,o,W=1536,H=448){
 const X=10.14*c.width,Z=c.depth*6.7,m=X/W,n=Z/H
 const diag=Math.hypot(m,n),D=new Float32Array(W*H).fill(34)
 const p=o.positions,I=o.indices,level=.38,points=new Float32Array(4)
 let k=0,segments=0
 function hit(a,b){
  const i=a*3,j=b*3
  if((p[i+1]<level)===(p[j+1]<level))return
  const t=(level-p[i+1])/(p[j+1]-p[i+1])
  points[k++]=(p[i]+(p[j]-p[i])*t)/m+W*.5-.5
  points[k++]=(p[i+2]+(p[j+2]-p[i+2])*t)/n+H*.5-.5
 }
 for(let i=0;i<I.length;i+=3){
  k=0;hit(I[i],I[i+1]);hit(I[i+1],I[i+2]);hit(I[i+2],I[i])
  if(k!==4)continue
  segments++
  const [a,b,x,y]=points,steps=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)*1.6))
  for(let j=0;j<=steps;j++){
   const ix=Math.round(a+(x-a)*j/steps),iy=Math.round(b+(y-b)*j/steps)
   if(ix>=0&&ix<W&&iy>=0&&iy<H)D[ix+iy*W]=0
  }
 }
 for(const s of [1,-1])for(let i=1;i<H-1;i++){
  const y=s===1?i:H-1-i
  for(let j=1;j<W-1;j++){
   const x=s===1?j:W-1-j,t=x+y*W
   D[t]=Math.min(D[t],D[t-s]+m,D[t-W*s]+n,D[t-W*s+1]+diag,D[t-W*s-1]+diag)
  }
 }
 const data=new Uint8Array(W*H),size=Math.min(23,Math.max(3,c.height*.336))
 for(let i=0;i<data.length;i++)data[i]=255*clamp(1-D[i]/size)*(1-smooth(.481,.506,Math.abs((i%W)/W-.5)))
 return {W,H,data,segments,scale:[1/X,1/Z],size}
}
function single(data,w,h,repeat=false){
 const t=new T.DataTexture(data,w,h,T.RedFormat)
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 t.needsUpdate=true
 return t
}
function foamTile(seed){
 const N=noise(seed+420),w=384,p=new Uint8Array(w*w)
 // Periodic multiscale wavelets. Independent of the coastline, so this
 // small detail image stays fixed at all camera distances.
 const F=(x,y,n)=>{
  const a=smooth(0,1,x),b=smooth(0,1,y)
  return (N(x*n,y*n)*(1-a)+N((x-1)*n,y*n)*a)*(1-b)+(N(x*n,(y-1)*n)*(1-a)+N((x-1)*n,(y-1)*n)*a)*b
 }
 for(let j=0;j<w;j++)for(let i=0;i<w;i++){
  const x=i/w,y=j/w
  p[i+j*w]=clamp(.51+.356*F(x,y,6)+.174*F(x,y,14)+.136*F(x,y,37)+.119*F(x,y,76)+.09*F(x,y,151))*255
 }
 return single(p,w,w,true)
}
export async function breakersSurface(c,o){
 const f=breakers(c,o),dist=single(f.data,f.W,f.H),foam=foamTile(c.seed)
 const m=new T.MeshStandardNodeMaterial()
 m.userData.own=[dist,foam]
 const p=positionLocal.xz,q=vec2(p.x.add(p.y.mul(.57)),p.y.sub(p.x.mul(.33)))
 const coast=texture(dist,p.mul(vec2(...f.scale)).add(.5)).r
 const n=await scan('sand_02','nor_gl')
 const drift=texture(foam,p.yx.mul(vec2(.012,.008))).r
 const low=texture(foam,p.mul(vec2(.019,.073)).add(drift.mul(.21))).r
 const crest=texture(foam,q.mul(vec2(.069,.103)).add(low.mul(.171))).r
 const small=texture(foam,p.mul(.265).add(crest.mul(.047))).r
 const n1=texture(n,q.mul(vec2(.142,.278)).add(crest.mul(.053)).add(low.mul(.11))).xy.sub(.5)
 const n2=texture(n,vec2(p.y.add(p.x.mul(.472)),p.x.sub(p.y.mul(.672))).mul(vec2(.276,.421)).add(small.mul(.024))).xy.sub(.5)
 const along=vec2(q.x.mul(.82).add(crest.mul(9)).add(drift.mul(13)).sin(),q.y.mul(2.36).add(low.mul(13)).sin())
 const D=coast.oneMinus().mul(f.size)
 const tide=low.sub(.43).mul(1.81).add(crest.sub(.48).mul(1.72)).add(small.sub(.5).mul(.81))
 const mark=D.add(tide.mul(1.36)).mul(1.99).sin().mul(.36)
 const surf=tide.mul(.89).add(mark).add(crest.mul(.44)).add(small.mul(.47)).add(n1.y.mul(2.13)).sub(D.mul(.282))
 const froth=surf.smoothstep(-.47,.36).mul(coast.smoothstep(.04,.64)).max(D.smoothstep(.09,.82).oneMinus().mul(.58))
 const seaFloor=coast.mul(.89).add(drift.mul(.37)).add(low.mul(.16)).add(crest.mul(.089)).sub(.128).smoothstep(.06,1.12)
 const water=mix(vec3(.006,.054,.072),vec3(.024,.218,.173),seaFloor)
 const wave=n1.mul(.47).add(n2.mul(.37)).add(along.mul(.013)).add(vec2(low,crest).sub(.5).mul(.113)).mul(froth.mul(.67).add(.87))
 m.colorNode=mix(water,vec3(.75,.85,.812),froth).mul(low.mul(.34).add(.839))
 m.roughnessNode=float(.195).add(froth.mul(.47)).add(small.mul(.09))
 m.normalNode=transformNormalToView(vec3(wave.x,1,wave.y).normalize())
 return m
}

