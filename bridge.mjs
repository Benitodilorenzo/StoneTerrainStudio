import {lower} from './levels.mjs'
import {generate,grow,lithology} from './rock.mjs'

// Shared Life/ForestEngine surface attributes. No separate game, world or lighting logic.
function attributes(g,j){
 if(g.colors)return [g.colors[j],g.colors[j+1],g.colors[j+2],.54,.48]
 const tint=lithology[g.cfg.rock].tint
 const light=(.67+.26*g.field[j+1])*(1-.18*g.cfg.wet)
 const above=Math.min(1,g.positions[j+1]/.18)
 const damp=Math.min(1,g.field[j]*.79+.1*g.field[j+2]+g.cfg.wet*.09)
 return [...tint.map(x=>Math.min(1,x*light)),above,damp]
}
export function attach(batch,body,leaves,{x=0,y=0,z=0,heading=0}={}){
 const c=Math.cos(heading),s=Math.sin(heading)
 for(const [name,g] of [['outcrop',body],['moss',leaves]]){
  if(!g?.indices.length)continue
  const to=batch.get(name),base=to.f.length,p=g.positions
  for(let j=0;j<p.length;j+=3){
   const [r,t,b,above,wet]=attributes(g,j)
   to.v([x+c*p[j]-s*p[j+2],y+p[j+1],z+s*p[j]+c*p[j+2]],[r,t,b],above,wet)
  }
  for(const id of g.indices)to.i.push(id+base)
 }
}
// Byte layout of ForestEngine/engine/src/mesh.rs, Mesh::encode. All arrays little endian.
export function nativeParts(body,leaves,heightAt,compact=false){
 if(compact){body=generate(body.cfg,heightAt,'near',true);leaves=grow(body)}
 if(new Uint8Array(new Uint16Array([1]).buffer)[0]!==1)throw Error('Little endian required')
 const enc=new TextEncoder(),parts=[enc.encode('FOREST01')]
 function surface(name,levels){
  const key=enc.encode(name)
  const nv=levels.reduce((a,m)=>a+m.positions.length/3,0)
  const ni=levels.reduce((a,m)=>a+m.indices.length,0)
  const v=new Float32Array(nv*16),i=new Uint32Array(ni),ranges=new Uint32Array(6)
  let vertex=0,offset=0
  levels.forEach((g,l)=>{
   ranges.set([offset,g.indices.length],2*l)
   for(const idx of g.indices)i[offset++]=idx+vertex
   for(let j=0;j<g.positions.length;j+=3){
    const base=16*vertex++
    v.set(g.positions.subarray(j,j+3),base)
    v.set(g.normals.subarray(j,j+3),base+3)
    v.set(attributes(g,j),base+6)
   }
  })
  parts.push(new Uint32Array([key.length]),key,new Uint32Array([nv,ni]),ranges,v,i)
 }
 surface('outcrop',[body,lower(body,compact?'mid':'ridge'),lower(body,compact?'far':'low')])
 if(leaves?.indices.length)surface('moss',[leaves])
 return parts
}

