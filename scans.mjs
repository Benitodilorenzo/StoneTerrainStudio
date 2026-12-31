import * as T from 'three/webgpu'
import {sprigs} from './sprigs.mjs'
import {mineralGrain} from './grain.mjs'
let shared
export async function stoneMaps(name,materialCache){
 if(materialCache?.name===name)return materialCache
 shared??={grain:mineralGrain(),sprigs:sprigs()}
 const maps={...shared},loader=new T.TextureLoader()
 maps.lichen=await loader.loadAsync('data:image/jpeg;base64,'+media['lichen_rock-Diffuse.jpg'])
 maps.lichen.wrapS=maps.lichen.wrapT=T.RepeatWrapping;maps.lichen.anisotropy=4;maps.lichen.colorSpace=T.SRGBColorSpace
 await Promise.all(['Color','NormalGL','Displacement'].map(async channel=>{
  const image=await loader.loadAsync('data:image/jpeg;base64,'+media['Moss001-'+channel+'.jpg'])
  image.wrapS=image.wrapT=T.RepeatWrapping;image.anisotropy=6
  if(channel==='Color')image.colorSpace=T.SRGBColorSpace
  maps['nap'+channel]=image
 }))
 await Promise.all(['Diffuse','arm','nor_gl','Displacement'].map(async channel=>{
  const image=await loader.loadAsync('data:image/jpeg;base64,'+media[name+'-'+channel+'.jpg'])
  image.wrapS=image.wrapT=T.RepeatWrapping;image.anisotropy=4
  if(channel==='Diffuse') image.colorSpace=T.SRGBColorSpace
  maps[channel]=image
 }))
 function sampler(img){
 const canvas=document.createElement('canvas'),size=canvas.width=canvas.height=512
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,size,size)
 const pixels=ctx.getImageData(0,0,size,size).data
 function at(x,y){return pixels[4*((x&511)+((y&511)<<9))]/255}
 function heightAt(u,v){
  let x=u*size-.5,y=(1-v)*size-.5,i=Math.floor(x),j=Math.floor(y);x-=i;y-=j
  return ((1-x)*at(i,j)+x*at(i+1,j))*(1-y)+((1-x)*at(i,j+1)+x*at(i+1,j+1))*y
 }
 return heightAt
 }
 const heightAt=sampler(maps.Displacement.image)
 heightAt.nap=sampler(maps.napDisplacement.image)
 return {maps,name,heightAt}
}
export function release(maps){
 for(const [name,map] of Object.entries(maps))if(!shared[name])map.dispose()
}

// Multiple specimens can share a scan without disposing a neighbour's maps.
const used=new Map()
export async function takeMaps(name){
 let item=used.get(name)
 if(!item){item={refs:0,loading:stoneMaps(name)};used.set(name,item)}
 item.refs++
 let data
 try{data=await item.loading}catch(e){if(!--item.refs)used.delete(name);throw e}
 let live=true
 return {data,drop(){
  if(!live)return
  live=false
  if(!--item.refs){used.delete(name);release(data.maps)}
 }}
}
