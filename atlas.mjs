import * as T from 'three/webgpu'
import {vec2,vec3,vec4,dot,mix,screenUV,uniform,texture,float,positionWorld,cameraPosition,positionView,output,cameraNear,cameraFar,viewZToPerspectiveDepth,cameraViewMatrix} from 'three/tsl'
import {zipSync,strToU8} from 'three/addons/libs/fflate.module.js'

// One 11x11 atlas per unique rock, including moss, from the ground to the zenith.
// Camera right is tangent to the azimuth. At the pole the basis stays well-defined.
export const rings=[24,24,24,24,16,8,1]
const grid=11
const V=(...a)=>new T.Vector3(...a)
const rad=Math.PI/180
const makeFrames=angles=>rings.flatMap((n,row)=>Array.from({length:n},(_,i)=>{
 const az=360*i/n,alt=angles[row],a=az*rad,b=alt*rad
 const face=V(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b))
 const right=V(Math.cos(a),0,-Math.sin(a))
 return {az,alt,face,right,up:V().crossVectors(face,right)}
})).map((f,i)=>({...f,index:i,col:i%grid,row:Math.floor(i/grid)}))

export const frames=makeFrames([0,15,30,45,60,75,90])
const slabFrames=makeFrames([0,8,19,32,49,68,90])
// Empty space in the square orthographic tiles can be extensive, especially
// for a slab. Retain the occupied span of each scanline, including edge
// bleed. Lossless. Hot directions are expanded directly into upload slots.
export function pack(data,tile,grid=11){
 const n=tile*grid,words=new Uint32Array(data.buffer,data.byteOffset,data.byteLength/4)
 const count=grid*grid*tile,spans=new Uint32Array(2*count+1)
 let used=0
 for(let k=0;k<count;k++){
  const i=Math.floor(k/tile),s=(Math.floor(i/grid)*tile+(k%tile))*n+(i%grid)*tile
  let lo=0,hi=tile
  while(lo<hi&&!words[s+lo])lo++
  while(hi>lo&&!words[s+hi-1])hi--
  spans[2*k]=used;spans[2*k+1]=lo
  used+=hi-lo
 }
 spans[2*count]=used
 const occupied=new Uint32Array(used)
 for(let k=0;k<count;k++){
  const i=Math.floor(k/tile),s=(Math.floor(i/grid)*tile+(k%tile))*n+(i%grid)*tile+spans[k*2+1]
  const lo=spans[k*2],hi=spans[k*2+2]
  occupied.set(words.subarray(s,s+hi-lo),lo)
 }
 return {tile,grid,occupied,spans,length:spans.byteLength+occupied.byteLength}
}
function unpack({tile,occupied,spans},id,dest,start,stride){
 for(let y=0;y<tile;y++){
  const j=(tile*id+y)*2
  dest.set(occupied.subarray(spans[j],spans[j+2]),start+y*stride+spans[j+1])
 }
}
export function expand(packed){
 const {tile,grid=11}=packed,size=tile*grid
 const out=new Uint32Array(size*size)
 for(let i=0;i<grid*grid;i++)unpack(packed,i,out,Math.floor(i/grid)*tile*size+(i%grid)*tile,size)
 return new Uint8Array(out.buffer)
}

// Rendering in batches keeps local interactions responsive. Restore scene
// changes synchronously before every readback.
export async function bake({renderer,scene,source,material,key,cfg,current,progress}){
 const views=cfg.height<.5*Math.max(cfg.width,cfg.depth)?slabFrames:frames
 const tile=256,size=tile*grid,origin=V(0,cfg.height*.5,0)
 const p=source.geometry.attributes.position
 let radius=0
 for(let i=0;i<p.count;i++)radius=Math.max(radius,Math.hypot(p.getX(i),p.getY(i)-origin.y,p.getZ(i)))
 const side=radius*2.09,dist=2*side
 // Single scanline of 11 tiles: colour and depth never require two full 2816² targets.
 const bytes=new Uint8Array(size*size*4)
 const rt=new T.RenderTarget(size,tile,{type:T.UnsignedByteType,generateMipmaps:false})
 const camera=new T.OrthographicCamera(-side*.5,side*.5,side*.5,-side*.5,.01,4*side)
 // A=0 is sky. Positive A contains normalised depth, RGB is sqrt(scene-linear/2).
 material.outputNode=vec4(output.rgb.mul(.5).max(0).sqrt(),positionView.z.add(dist).div(side).add(.5).clamp(.004,1))
 const tmp=new T.Mesh(source.geometry,material)
 tmp.receiveShadow=tmp.castShadow=true
 try{
  for(let off=0;off<frames.length;off+=11){
   if(!current())return null
   const target=renderer.getRenderTarget(),auto=renderer.autoClear,shadow=key.shadow.autoUpdate
   const hide=scene.children.filter(m=>m.isMesh&&m.visible)
   hide.forEach(m=>m.visible=false)
   scene.add(tmp);key.shadow.autoUpdate=false;key.shadow.needsUpdate=true
   try{
    renderer.setRenderTarget(rt)
    for(let i=off;i<off+11;i++){
     const f=views[i]
     camera.position.copy(origin).addScaledVector(f.face,dist)
     camera.up.copy(f.up);camera.lookAt(origin)
     rt.viewport.set(f.col*tile,0,tile,tile)
     renderer.autoClear=i===off
     renderer.render(scene,camera)
    }
   }finally{
    scene.remove(tmp);hide.forEach(m=>m.visible=true)
    renderer.setRenderTarget(target);renderer.autoClear=auto;key.shadow.autoUpdate=shadow;key.shadow.needsUpdate=true
   }
   const row=await renderer.readRenderTargetPixelsAsync(rt,0,0,size,tile)
   if(!current())return null
   const dest=off*tile*tile*4
   if(renderer.backend.isWebGPUBackend)bytes.set(row,dest)
   else for(let j=0;j<tile;j++)bytes.set(row.subarray((tile-j-1)*size*4,(tile-j)*size*4),dest+j*size*4)
   progress(off+11)
   await new Promise(resolve=>requestAnimationFrame(resolve))
  }
  if(!current())return null
  const mid=shrink(bytes,size),mini=shrink(mid,size/2)
  bleed(bytes,size);bleed(mid,size/2);bleed(mini,size/4)
  return {tile,size,bytes:pack(bytes,tile),mid:pack(mid,tile/2),mini:pack(mini,tile/4),side,origin,views,recipe:{...cfg}}
 }finally{material.dispose();rt.dispose()}
}
// Bleed only RGB across one empty texel to avoid a dark rim under bilinear filtering.
export function bleed(bytes,size){
 const row=size*4
 for(let k=row+4;k<bytes.length-row-4;k+=4)if(!bytes[k+3]){
  const n=bytes[k-1]?k-4:bytes[k+7]?k+4:bytes[k+3-row]?k-row:bytes[k+3+row]?k+row:-1
  if(n>=0){bytes[k]=bytes[n];bytes[k+1]=bytes[n+1];bytes[k+2]=bytes[n+2]}
 }
}
// Downsample each frame independently. Keep the unassociated colour of a
// partially covered texel, and skip empty contributions when averaging depth.
export function shrink(bytes,size){
 const b=new Uint8Array(size*size)
 for(let y=0;y<size;y+=2)for(let x=0;x<size;x+=2){
  const k=(y*size+x)*4
  let count=0,r=0,g=0,bl=0,z=0
  for(const s of [k,k+4,k+4*size,k+4*size+4])if(bytes[s+3]){
   count++;r+=bytes[s];g+=bytes[s+1];bl+=bytes[s+2];z+=bytes[s+3]
  }
  if(count>1){
   const i=y*size+2*x
   b[i]=Math.round(r/count);b[i+1]=Math.round(g/count);b[i+2]=Math.round(bl/count);b[i+3]=Math.round(z/count)
  }
 }
 return b
}
export function nearest(direction,count=3,views=frames){
 const a=views.map(f=>({f,c:direction.dot(f.face)})).sort((a,b)=>b.c-a.c)
 // Use continuous weights, including across 0/360 degrees and the polar cap.
 const ref=a[count].c
 const out=a.slice(0,count)
 let sum=0
 for(const x of out){x.w=((x.c-ref)/Math.max(.0000001,1-x.c))**1.14;sum+=x.w}
 for(const x of out)x.w=sum>0?x.w/sum:1/count
 return out
}
// Depth is not opacity. Independent coverage lets the filter recover the
// sample's real depth instead of pulling the sky towards the silhouette.
function layer(atlas,lod,q,ray){
 const detail=lod==='detail',deep=lod!=='card'
 const bytes=detail?atlas.bytes:deep?atlas.mid:atlas.mini
 const tile=bytes.tile,count=detail?4:deep?3:2
 const pixels=new Uint8Array(tile*tile*count*4),words=new Uint32Array(pixels.buffer)
 const mask=new Uint8Array(words.length)
 const tex=new T.DataTexture(pixels,tile,tile*count)
 const coverMap=new T.DataTexture(mask,tile,tile*count,T.RedFormat)
 const residents=new Array(count).fill(-1)
 function upload(f,index){
  if(residents[index]===f.index)return
  residents[index]=f.index
  const first=index*tile*tile,end=first+tile*tile
  words.fill(0,first,end)
  unpack(bytes,f.index,words,first,tile)
  for(let k=first;k<end;k++)mask[k]=pixels[4*k+3]===0?0:255
  tex.needsUpdate=coverMap.needsUpdate=true
 }
 for(const map of [tex,coverMap]){
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 }
 const slots=[],footprint=uniform(1/tile)
 let rgb=vec3(0),alpha=float(0),travel=float(0)
 for(let i=0;i<count;i++){
  const right=uniform(V()),up=uniform(V()),face=uniform(V()),cell=uniform(V())
  slots.push({right,up,face,cell})
  const project=p=>vec2(dot(p,right),dot(p,up).negate())
  const base=project(q).add(.5),delta=project(ray)
  const coord=uv=>uv.clamp(.5/tile,1-.5/tile).add(cell.xy).div(vec2(1,count))
  const sample=uv=>texture(tex,coord(uv)).level(0)
  const cov=uv=>texture(coverMap,coord(uv)).level(0).r
  const depth=uv=>sample(uv).a.div(cov(uv).max(.08))
  const z=dot(q,face),denom=dot(ray,face).max(.42)
  const shift=value=>value.sub(.5).sub(z).div(denom)
  const d=depth(base)
  let t
  if(deep){
   // Find the forward shoulder of a tilted slab, then reproject it. Never
   // use an empty sample as a depth, even at grazing angles.
   const advance=depth(base.add(delta.mul(.21)))
   const retreat=depth(base.sub(delta.mul(.18)))
   const candidate=advance.greaterThan(.025).select(advance,retreat)
   const start=d.greaterThan(.025).select(d,candidate)
   const t1=start.greaterThan(.025).select(shift(start),float(0))
   const step=depth(base.add(delta.mul(t1)))
   t=step.greaterThan(.025).select(shift(step),t1)
   if(detail){
    const value=depth(base.add(delta.mul(t))),extra=shift(value)
    const refine=value.greaterThan(.025).and(extra.sub(t).abs().lessThan(.09))
    t=refine.select(extra,t)
   }
  }else t=d.greaterThan(.025).select(shift(d),float(0))
  const uv=base.add(delta.mul(t))
  // Subpixel integration with a rotated 4-tap pattern. The source RGB is
  // already dilated at the boundary. Coverage is continuous in all tiers.
  const a=vec2(.375,.125).mul(footprint),b=vec2(-.125,.375).mul(footprint)
  const edge=cov(uv.add(a)).add(cov(uv.sub(a))).add(cov(uv.add(b))).add(cov(uv.sub(b))).mul(.25)
  const color=sample(uv)
  const weight=edge.mul(cell.z)
  rgb=rgb.add(color.rgb.mul(color.rgb).mul(weight.mul(2)))
  alpha=alpha.add(weight);travel=travel.add(t.mul(weight))
 }
 function update(dir,pixels){
  const chosen=nearest(dir,count,atlas.views)
  footprint.value=Math.min(2.4/tile,Math.max(.79/tile,1.08/pixels))
  // Keep the resident directions in place when their weights cross.
  const remaining=chosen.filter(x=>!residents.includes(x.f.index))
  for(let i=0;i<count;i++){
   const {f,w}=chosen.find(item=>item.f.index===residents[i])||remaining.shift()
   const s=slots[i]
   s.right.value.copy(f.right);s.up.value.copy(f.up);s.face.value.copy(f.face)
   upload(f,i);s.cell.value.set(0,i,w)
  }
  return chosen[0].f
 }
 return {rgb,alpha,travel,update,bytes:pixels.byteLength+mask.byteLength,dispose(){tex.dispose();coverMap.dispose()}}
}

// A single camera-facing quad for both image resolutions while their
// weights cross. Only the last geometry-to-image band uses a local capture.
export function impostor(atlas,lod,next=null,bridge=null){
 const mat=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
 const plane=new T.Mesh(new T.PlaneGeometry(atlas.side*1.25,atlas.side*1.25),mat)
 plane.renderOrder=2;plane.position.copy(atlas.origin)
 const q=positionWorld.sub(uniform(plane.position)).div(atlas.side)
 const ray=cameraPosition.sub(positionWorld).normalize()
 const first=layer(atlas,lod,q,ray),second=next?layer(atlas,next,q,ray):null
 const factor=uniform(0)
 let {rgb,alpha,travel}=first
 if(second){
  rgb=mix(rgb,second.rgb,factor)
  alpha=mix(alpha,second.alpha,factor)
  travel=mix(travel,second.travel,factor)
 }
 const offset=travel.div(alpha.max(.001))
 if(bridge){
  const uv=screenUV.mul(bridge.sample.xy).add(bridge.sample.zw)
  const other=texture(bridge.target.texture,uv).level(0)
  rgb=mix(other.rgb,rgb,factor)
  alpha=mix(other.a,alpha,factor)
 }
 mat.colorNode=rgb.div(alpha.max(.0001))
 mat.opacityNode=alpha
 mat.alphaTest=.002
 const z=positionView.z.add(cameraViewMatrix.mul(vec4(ray,0)).z.mul(offset).mul(atlas.side))
 mat.depthNode=viewZToPerspectiveDepth(z,cameraNear,cameraFar)
 function update(camera,t,extent){
  factor.value=t
  plane.lookAt(camera.position)
  const dir=camera.position.clone().sub(plane.position).normalize()
  const a=first.update(dir,extent)
  if(second)second.update(dir,extent)
  return a
 }
 return {plane,update,bytes:first.bytes+(second?.bytes||0),dispose(){first.dispose();second?.dispose();mat.dispose();plane.geometry.dispose()}}
}
export async function png(bytes,size,depth=false){
 const c=document.createElement('canvas');c.width=c.height=size
 const ctx=c.getContext('2d'),im=ctx.createImageData(size,size)
 const srgb=Array.from({length:256},(_,i)=>{
  const v=2*(i/255)**2
  return 255*(v<.0031308?v*12.92:1.055*v**(1/2.4)-.055)
 })
 for(let i=0;i<bytes.length;i+=4){
  const a=bytes[i+3]
  for(let j=0;j<3;j++)im.data[i+j]=depth?a:srgb[bytes[i+j]]
  im.data[i+3]=depth||a?255:0
 }
 ctx.putImageData(im,0,0)
 const blob=await new Promise(resolve=>c.toBlob(resolve))
 return new Uint8Array(await blob.arrayBuffer())
}
export async function archive(a){
 const middle=expand(a.mid)
 const info={format:a.format||'anderswelt-rock-atlas-2',tiles:{detail:a.tile,depth:a.tile/2,far:a.tile/4},tile:a.tile,grid:a.bytes.grid??11,sideMetres:a.side,origin:a.origin.toArray(),recipe:a.recipe,
  mapping:'Rows from top, +Y up, camera from +Z towards origin at azimuth 0, +X at 90. Orthographic, centre of each tile at origin. One square spans sideMetres. Preview PNG in sRGB, no tone mapping. Depth byte 0 is sky. Signed distance towards camera in m = (byte / 255 - 0.5) * sideMetres. Packed raw RGBA8 rows with RGB=sqrt(linear/2) and depth in A. 64px tiles in far, 128px tiles in depth and previews, 256px tiles in detail.',
  frames:a.views.map(({index,col,row,az,alt})=>({index,col,row,az,alt}))}
 return new Blob([zipSync({'views.json':strToU8(JSON.stringify(info,null,2)),'views.png':[await png(middle,a.size/2),{level:0}],
  'z.png':[await png(middle,a.size/2,true),{level:0}],'detail.rgba':expand(a.bytes),'depth.rgba':middle,'far.rgba':expand(a.mini)},{level:4})],{type:'application/zip'})
}

