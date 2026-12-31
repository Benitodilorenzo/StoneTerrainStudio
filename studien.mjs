import * as T from 'three/webgpu'
import {sculpt,escarpment,clamp,smooth,noise,rng} from './reliefraum.mjs'
import {terrain} from './boden.mjs'
import {imprints,fromStamps} from './tritt.mjs'
import {stoneTrim,pierPlan} from './gewande.mjs'
import {stoneLayers} from './lagen.mjs'
import {wall,refine} from './mauer.mjs'
import {sea,reliefStone,geometry,groundSkin,attr,scan} from './naturlicht.mjs'
import {flora,herbs,garden,crevices,fragments,litter} from './bewuchs.mjs'

import {sections,attachLOD} from './abschnitte.mjs'
import {climate,shoreMaterial} from './felslicht.mjs'
import {coast} from './brandung.mjs'
import {well} from './brunnen.mjs'
import {building} from './bauwerk.mjs'
export {types,recipe} from './rezept.mjs'
export function freeGroup(root){
 root.traverse(o=>o.userData.lod?.gc())
 const geo=new Set(),material=new Set()
 root.traverse(m=>{if(m.geometry)geo.add(m.geometry);if(m.material)material.add(m.material)})
 for(const g of geo)g.dispose()
 for(const mat of material){for(const img of mat.userData.own||[])img.dispose();mat.dispose()}
 root.clear()
}
const V=(...a)=>new T.Vector3(...a)
export async function make(c,masks,stamps,sun){
 const root=new T.Group(),X=c.width,Y=c.height,Z=c.depth,rand=rng(c.seed)
 const N=noise(c.seed+2)
 const add=(m,tag,asset=false)=>{
  if(!m)return
  m.name=tag;m.userData.asset=asset;m.castShadow=true;m.receiveShadow=true;root.add(m)
  return m
 }
 const info={root,eye:[.35,.49,1],target:[0,Y*.48,0],subtitle:'',volume:null}
 async function base(style,x,z,dy,relief=.4){
  if(c.site)return {sample:()=>dy}
  const cfg={...c,mode:'ground',style,width:x,depth:z,relief,path:0,wet:c.wet*.65}
  const {mat,read}=await groundSkin(cfg)
  const o=terrain(cfg,read,68),p=o.positions
  for(let i=0;i<p.length;i+=3){
   const b=Math.abs(p[i+2]),s=smooth(.19,1.3,b)
   p[i+1]=p[i+1]*(.018+.982*s)+dy
  }
  const ground=add(new T.Mesh(geometry(o),mat),'Surroundings')
  ground.castShadow=false
  return o
 }
 try{
 if(c.mode==='draw'){
  const shell=sculpt(c,masks)
  add(await reliefStone(c,shell,sun),'Freeform',true)
  info.scale=Math.max(Y*1.35,X*.94,Z*1.14);info.eye=[.41,.26,1];info.subtitle='Three-axis outline'
 }else if(c.style==='well'||c.style==='spring'){
  await well(c,info,add,c.site?null:base)
 }else if(c.style==='plan'){
  await building(c,info,add,c.site?null:base)
 }else if(c.style==='coast'){
  await coast(c,info,add)
 }else if(c.mode==='cliff'){
  const tropic=c.style==='gorge'||c.style==='shelter',o=escarpment(c)
  const main=add(new T.Mesh(climate(c,geometry(o),false),await shoreMaterial(c,true)),'Cliff',true)
  if(c.life)add(crevices(c,main),'Crevice plants')
  const site=await base(tropic?'forest':'earth',X*2,X*1.7,-.052,1)
  const nook=c.style==='shelter'
  const bits=fragments(c,nook?164:41,(r,i)=>{
   if(i>=41){
    const l=r()<.5?-1:1,fall=r(),w=r()
    const x=(.069+l*(.167+(w-.5)*.167))*X,z=(fall-.36)*Z*.688
    const s=.044+r()**4*(fall>.42?.387:1.04)
    return [x,site.sample(x,z)-.103*s,z,s]
   }
   const x=(r()-.5)*X,s=.23+(c.style==='shelter'&&Math.abs(x-.073*X)<.144*X?.31:2.7)*r()**4,z=o.face(x,.1)+s*(.15+r()*.94)
   return [x,s*.026,z,s]
  })
  const talus=add(new T.Mesh(climate(c,geometry(bits),false),main.material),'Talus',true)
  if(tropic&&!c.site){
   const f=flora(c.seed)
   for(let i=0;i<345*c.life;i++){
    const x=(rand()-.5)*X
    if(c.style==='shelter'&&Math.abs(x-X*.064)<.097*X&&rand()<.91)continue
    const z=o.face(x,.1)+rand()*Z*.79
    if(!nook)f.plant(x,site.sample(x,z)-.018,z,rand()**2*.91+.23,true)
    else{
     const y=site.sample(x,z)-.008
     if(i%34===1)f.fern(x,y,z,.317+rand()*.45)
     else f.plant(x,y,z,.124+rand()**2*.343)
     for(let j=0;j<20;j++){
      const l=x+(rand()-.5)*.498,t=z+(rand()-.5)*.48
      f.blade(l,site.sample(l,t)-.009,t,.006+rand()*.007,.059+rand()**1.4*.233,(rand()-.5)*.148,.111*rand(),0x626e28)
     }
    }
   }
   if(nook)for(let i=0;i<400*c.life;i++){
    const x=(.069+(rand()<.5?-1:1)*(.139+rand()*.157))*X,z=(rand()-.29)*Z*.49,y=site.sample(x,z)-.011
    if(i%43===1)f.fern(x,y,z,.234+rand()*.417)
    else if(i%3===0)f.plant(x,y,z,.054+rand()*.224)
    for(let n=0;n<12;n++)f.blade(x+(rand()-.5)*.132,y,z+(rand()-.5)*.146,.006,.052+rand()**2*.149,(rand()-.5)*.12,.084*rand(),rand()<.32?0x7d752b:0x556020)
   }
   add(f.mesh(),'Foot of slope')
  }
  info.target=[0,.4*Y,.22*Z];info.eye=[.46,.06,1]
  attachLOD(info,[await sections(main,{size:5.7,limits:[4.8,11,24,66],proxy:3650,error:.024}),await sections(talus,{size:4.7,limits:[3.8,9,21,59],proxy:1320})],root.children.filter(o=>!o.userData.asset&&o.name!=='Surroundings').map(o=>[o,36]))
  info.scale=Math.max(Y*.94,X*.58);info.subtitle='Fractures and ledges'
 }else if(c.mode==='ground'){
  const {mat,read}=await groundSkin({...c,marked:true})
  const baseSoil=terrain(c,read,c.style==='snow'?240:202)
  const marks=fromStamps(stamps)
  for(const stamp of stamps)if(stamp[4]!=='foot')baseSoil.paint(...stamp)
  let floor=imprints(c,baseSoil,marks)
  const mesh=add(new T.Mesh(geometry(floor),mat),'Ground',true)
  const bark=(c.life&&['forest','leaves'].includes(c.style))?await scan('medieval_wood'):null
  let plants=add(herbs(c,floor),'Ground cover'),brush=bark&&add(litter(c,floor,bark),'Deadwood')
  info.pick=mesh;info.sample=(...p)=>floor.sample(...p)
  info.contact=()=>floor.detail
  info.paint=(stamp,last=true)=>{
   if(stamp[4]==='foot')marks.push([stamp[0],stamp[1],stamp[2],stamp[3],stamp[5],marks.length%2?-1:1])
   else baseSoil.paint(...stamp)
   if(!last)return
   if(marks.length){
    floor=imprints(c,baseSoil,marks)
    const prev=mesh.geometry
    mesh.geometry=geometry(floor);prev.dispose()
   }else{
    const g=mesh.geometry
    g.attributes.position.needsUpdate=g.attributes.soil.needsUpdate=true
    g.computeVertexNormals();g.computeBoundingSphere()
   }
  }
  info.replant=()=>{
   if(plants){root.remove(plants);plants.geometry.dispose();plants.material.dispose()}
   plants=add(herbs(c,floor),'Ground cover')
   if(brush){
    root.remove(brush);brush.geometry.dispose();brush.material.dispose()
    brush=add(litter(c,floor,bark),'Deadwood')
   }
  }
  info.scale=Math.max(Z*.64,X*.51);info.target=[0,.025,0];info.eye=[.27,.64,1];info.subtitle='Terrain and walking surface'
 }else{
  const shell=wall(c),map=await stoneLayers(c),mat=map.mat
  const near=geometry(c.batch?shell:refine(c,shell,map))
  info.baseTriangles=shell.indices.length/3
  if(c.batch){
   const row=new T.InstancedMesh(near,mat,100),mx=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),scale=V(1,1,1)
   for(let i=0;i<100;i++){
    const x=i%10,z=Math.floor(i/10)
    q.setFromAxisAngle(V(0,1,0),(rand()-.5)*.24+(rand()<.5?Math.PI:0))
    scale.set(.84+.19*rand(),.77+rand()*.41,.9+.2*rand())
    v.set((x-4.5)*(X+.76),0,(z-4.5)*(X*.46+Z+1.6))
    row.setMatrixAt(i,mx.compose(v,q,scale))
    row.setColorAt(i,new T.Color().setRGB(.71+rand()*.32,.71+rand()*.28,.69+rand()*.26))
   }
   add(row,'100 wall instances',true)
   info.scale=(X+.7)*8;info.target=[0,0,0];info.eye=[.51,.85,1]
   info.subtitle='100 instances · One wall family'
  }else{
   const body=add(new T.Mesh(near,mat),'Wall',true)
   const dress=await stoneTrim(pierPlan(c,shell),add)
   if(Math.abs(c.bend)<.05&&c.life)add(garden(c,shell),'Border')
   let groundBlocks
   const floor=await base(c.style==='ruin'?'leaves':'earth',X*3,X*2.7,-.029,.44)
   if(c.style==='ruin'&&c.life&&!c.site){
    const foground={...c,style:'leaves',width:X*1.76,depth:X*1.08,life:c.life*.34}
    const fall=fragments(c,33,r=>{
     const x=(r()-.43)*X*1.22,z=Z*.5+r()**2*X*.38
     return [x,floor.sample(x,z),z,.115+r()**2*.56]
    })
    const debris=add(await reliefStone(c,fall,sun),'Rubble')
    groundBlocks=await sections(debris,{size:3.26,limits:[1.88,3.8,7.36,16.9],ratios:[.87,.42,.19,.093],axis:'xz',proxy:460})
    add(herbs(foground,floor),'Fern border')
    add(litter(foground,floor,await scan('medieval_wood')),'Deadwood')
   }
   info.scale=Math.max(X*.99,Y*1.37,Z*2);info.eye=[.32,.19,1]
   attachLOD(info,[await sections(body,{size:2.33,limits:[2.8,5.5,10,19],far:geometry(shell),axis:'xz'}),dress,groundBlocks],root.children.filter(o=>!o.userData.asset&&o.name!=='Surroundings').map(o=>[o,18]))
   info.subtitle='Continuous shell · '+info.baseTriangles+' Δ at distance'
  }
 }
 return info
 }catch(e){freeGroup(root);throw e}
}
