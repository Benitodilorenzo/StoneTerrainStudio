import * as T from 'three/webgpu'
import {uniform,attribute,mix,positionLocal} from 'three/tsl'
import {generate,lithology} from './rock.mjs'
import {bakeField} from './anchor.mjs'
import {inspectMaterial} from './material.mjs'
import {plan,lower,meshSteps} from './levels.mjs'
import {geology} from './distance.mjs'
import {make} from './studien.mjs'
import {takeMaps} from './scans.mjs'

// A placed rock uses the studio's anchored volume and progressively nested mesh.
// Only build the levels actually seen. The site's atlas covers distant views.
async function stone(c,sun){
 const {data,drop}=await takeMaps(lithology[c.rock].map)
 let surface,material
 try{
  const mesh=generate(c,data.heightAt)
  surface=bakeField(mesh)
  const morph=uniform(0),dir=uniform(sun.clone())
  material=inspectMaterial(c,{...data.maps,surface},uniform(c.wet),dir)
  material.positionNode=mix(positionLocal,attribute('coarse','vec3'),morph)
  const full=geology(mesh),pool=new Map([['fine',full]])
  const obj=new T.Mesh(full,material),root=new T.Group()
  obj.name='Rock';obj.receiveShadow=obj.castShadow=true;obj.userData.asset=true
  root.add(obj)
  const center=new T.Vector3(0,c.height*.5,0),major=Math.max(c.width,c.height,c.depth)
  const spin=new T.Quaternion()
  let key='fine'
  obj.userData.lod={
   full:()=>full,
   metrics:()=>({total:full.index.count/3,visible:obj.geometry.index.count/3,level:key}),
   gc(){for(const g of pool.values())if(obj.geometry!==g)g.dispose();surface.map.dispose();drop()}
  }
  return {root,update(eye,px,lock){
   dir.value.copy(sun).applyQuaternion(spin.copy(root.quaternion).invert())
   const d=Math.max(eye.position.distanceTo(center),.01)
   const {from,t}=plan(major*px/(2*d*Math.tan(eye.fov*Math.PI/360)),d*root.scale.x)
   const lod=lock>=0?['fine','ridge','shelf','far'][lock]||'far':from==='macro'?'fine':Object.hasOwn(meshSteps,from)?from:'far'
   const progress=lock<0&&from===lod&&lod!=='far'?t:0
   if(!pool.has(lod))pool.set(lod,geology(lower(mesh,lod)))
   const changed=key!==lod||morph.value!==progress
   obj.geometry=pool.get(lod);morph.value=progress;key=lod
   return changed
  }}
 }catch(err){material?.dispose();surface?.map.dispose();drop();throw err}
}
export async function makeNature(p,sun){
 const c=p.recipe,masks=c.masks?.map(v=>v?Uint8Array.from(atob(v),j=>j.charCodeAt(0)):null)
 const b=p.kind==='rock'?await stone(c,sun):await make({...c,site:true},masks,c.stamps,sun)
 b.root.scale.setScalar(p.scale)
 b.root.userData.sink=p.sink
 return b
}
