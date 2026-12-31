import * as T from 'three/webgpu'

// A small periodic, linear data map shared by the four minerals. One texel
// spans 0.18–0.43 mm in the viewer. Channels: two relief slopes, mineral
// reflectance around 0.5 and open pores. Mips suppress subpixel sparkle.
let sharedGrain
export function mineralGrain(){
 if(sharedGrain)return sharedGrain
 const size=512,cells=88,len=cells*cells
 const out=new Uint8Array(size*size*4),height=new Float32Array(size*size)
 const cx=new Float32Array(len),cy=new Float32Array(len),tone=new Float32Array(len),rise=new Float32Array(len)
 let seed=34871
 const random=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 for(let i=0;i<len;i++){
  cx[i]=.08+.84*random();cy[i]=.08+.84*random()
  const t=random()
  tone[i]=t<.08?-.34:t>.935?.39:(random()-.5)*.37
  rise[i]=t<.04?-.59:t>.935?.31:random()*.31
 }
 const pack=x=>Math.round(Math.max(0,Math.min(1,x))*255)
 const wrap=x=>(x+cells)%cells
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const k=y*size+x,u=x*cells/size,v=y*cells/size
  let dist=10,next=10,id
  for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){
   const ix=(u|0)+i,iy=(v|0)+j,q=wrap(ix)+wrap(iy)*cells
   const dx=u-ix-cx[q],dy=v-iy-cy[q],d=dx*dx+dy*dy
   if(d<dist){next=dist;dist=d;id=q}
   else if(d<next)next=d
  }
  const ridge=Math.max(0,1-(Math.sqrt(next)-Math.sqrt(dist))*5.2)
  const pore=Math.max(0,Math.min(1,(dist-.34)*3.2))*ridge
  const dust=(random()-.5)*.21
  height[k]=rise[id]*(1-.6*ridge)-.24*dist-.08*ridge-.23*pore+dust*.71
  out[k*4+2]=pack(.524+tone[id]*(1-ridge*.6)-ridge*.077-pore*.36+dust)
  out[k*4+3]=pack(pore+Math.max(0,-rise[id])*.41)
 }
 const at=(x,y)=>height[(x&511)+(y&511)*512]
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const k=4*(y*size+x)
  out[k]=pack(.5+(at(x-1,y)-at(x+1,y))*.62)
  out[k+1]=pack(.5+(at(x,y-1)-at(x,y+1))*.62)
 }
 const t=new T.DataTexture(out,size,size)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4
 t.needsUpdate=true
 return sharedGrain=t
}
