import * as T from 'three/webgpu'

// A 6.4 cm periodic patch. Rasterise curved, tapered leaflets once into a
// shared micro-normal/reflectance map. Nothing here adds scene geometry.
export function sprigs(){
 const n=512,rgba=new Uint8Array(4*n*n)
 const z=new Float32Array(n*n)
 let seed=1273451
 const f=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 const pack=x=>Math.round(Math.max(0,Math.min(1,x))*255)
 const at=(x,y)=>(x&511)+(y&511)*512
 for(let k=0;k<n*n;k++){
  rgba[4*k]=rgba[4*k+1]=128
  rgba[4*k+2]=pack(.1+.18*f());rgba[4*k+3]=pack(.15+.3*f())
 }
 for(let j=0;j<3200;j++){
  const x=f()*n,y=f()*n,theta=f()*6.28,spread=.44+f()*.81
  const incline=f()*1.7-.85,base=.6*f()+.1,tint=f(),stem=f()*.44+.66
  const count=6+Math.floor(f()*7)
  for(let l=0;l<count;l++){
   const phi=theta+2.4*l+.4*f(),cs=Math.cos(phi),sn=Math.sin(phi),level=l/count
   const len=spread*(5.1+f()*5.6)*(1-.55*level),width=(.95+f()*1.14)*spread
   const bend=(f()-.5)*.8,r=Math.ceil(len+width)
   const startX=Math.round(x+level*4.4*incline),startY=Math.round(y-level*2.8)
   const spring=.55+f()*.48
   for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    const u=(dx*cs+dy*sn)/len
    if(u<0||u>=1)continue
    const radius=width*(.23+3.45*u*(1-u))*(1-.5*u)
    const v=(dy*cs-dx*sn-bend*u*u)/radius
    if(Math.abs(v)>1)continue
    const k=at(startX+dx,startY+dy)
    const top=base+.43*level+.26*spring*u+.13*(1-v*v)+.12*u*(1-u)
    if(z[k]>=top)continue
    z[k]=top
    const across=.31*v,along=(u-.56)*.48
    rgba[k*4]=pack(.5+along*cs-across*sn)
    rgba[k*4+1]=pack(.5+along*sn+across*cs)
    rgba[k*4+2]=pack((.15+.22*level+.38*u+.15*(1-Math.abs(v)))*spring*stem+.06*base)
    rgba[k*4+3]=pack(.5*tint+.5*u)
   }
  }
 }
 const tex=new T.DataTexture(rgba,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true
 return tex
}
