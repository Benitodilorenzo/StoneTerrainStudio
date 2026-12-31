import {bundle} from './modell-test.mjs'
import {kuesten} from './bauarten.mjs'
import assert from 'node:assert/strict'
const {profile,sections,Mesh,MeshBasicMaterial,DoubleSide,Raycaster,PerspectiveCamera,Vector3,geometry}=await bundle("export {profile} from './brandung.mjs';export {geometry} from './naturlicht.mjs';export {sections} from './abschnitte.mjs';export {Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3,PerspectiveCamera} from 'three/webgpu'")
for(const seed of [284,661,1291,8457]){
 const c={wear:.63,...kuesten.brandungstor[1],seed},o=profile(c),a=o.archway
 const m=new Mesh(geometry(o),new MeshBasicMaterial({side:DoubleSide}))
 const lod=await sections(m,{size:Math.max(14,c.width*.58),limits:[25,66,147,364],ratios:[1,.573,.271,.106],error:.016,axis:'xy',proxy:4600,caps:o.caps})
 const cam=new PerspectiveCamera(45,1.77,.062,5000)
 cam.position.set(0,800,4000)
 const tri=[]
 for(let n=0;n<5;n++){
  lod.update(cam,900,n===4?-1:n)
  const [cos,sin]=a.angle,dir=new Vector3(sin,0,-cos)
  const crossing=(h,t=0)=>{
   const center=new Vector3(a.x+cos*t,h,a.z+sin*t)
   return new Raycaster(center.addScaledVector(dir,-c.depth*.28),dir,0,.56*c.depth).intersectObject(m,false).length
  }
  assert.equal(crossing(.18*a.height),0,'Central gap at seed '+seed+' LOD '+n)
  assert.equal(crossing(.23*a.height,-.051*a.width),0,'Left gap at seed '+seed+' LOD '+n)
  assert.equal(crossing(.17*a.height,.05*a.width),0,'Right gap at seed '+seed+' LOD '+n)
  assert.ok(crossing(.49*a.height)>0,'Arch roof '+seed+' LOD '+n)
  tri.push(lod.metrics().visible)
 }
 assert.equal(lod.metrics().counts[4],lod.segments().length)
 console.log(seed,'Verified 20 sight lines',tri)
}
