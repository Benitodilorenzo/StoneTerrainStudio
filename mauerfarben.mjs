import * as T from 'three/webgpu'
import {texture,int} from 'three/tsl'

// Three full-size colour plates, one binding. Sharing actual array layers
// keeps bilinear filtering and every mip confined to its own 1024² image.
// One promise also covers several buildings being placed at once.
let pending
async function packPlates(){
 const side=1024,channels=4,stride=side*side*channels
 const plates=['mossy_rock-Diffuse','Moss001-Color','clay_plaster-Diffuse']
 const bytes=new Uint8Array(stride*plates.length)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=side
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.translate(0,side);ctx.scale(1,-1)
 for(const [i,name] of plates.entries()){
  const source=new Image()
  source.src='data:image/jpeg;base64,'+media[name+'.jpg']
  await source.decode()
  if(source.width!==side||source.height!==side)throw Error('Check material map resolution: '+name)
  ctx.drawImage(source,0,0)
  bytes.set(ctx.getImageData(0,0,side,side).data,i*stride)
 }
 const stack=new T.DataArrayTexture(bytes,side,side,plates.length)
 stack.name='Wall · Lichen, moss and clay plaster'
 stack.wrapS=stack.wrapT=T.RepeatWrapping
 stack.magFilter=T.LinearFilter;stack.minFilter=T.LinearMipmapLinearFilter
 stack.generateMipmaps=true;stack.anisotropy=6;stack.colorSpace=T.SRGBColorSpace
 stack.needsUpdate=true
 return stack
}
export function plates(){
 return pending??=packPlates().catch(err=>{pending=null;throw err})
}
export const pigment=(stack,layer,uv)=>texture(stack,uv).depth(int(layer))

