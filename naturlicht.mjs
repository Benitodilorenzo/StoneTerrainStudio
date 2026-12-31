import * as T from 'three/webgpu'
import {texture,uv,attribute,vec2,vec3,float,mix,positionLocal,normalLocal,transformNormalToView,normalMap,uniform,instanceIndex,cameraPosition,positionWorld} from 'three/tsl'
import {smooth,noise,clamp} from './reliefraum.mjs'
import {soils} from './boden.mjs'
import {lithology} from './rock.mjs'
import {takeMaps} from './scans.mjs'
import {inspectMaterial} from './material.mjs'
import {waterEvents} from './water.mjs'

const cache=new Map()

export function attr(a,n=3){return new T.BufferAttribute(a,n)}
export function geometry(o){
 const g=new T.BufferGeometry()
 g.setAttribute('position',attr(o.positions))
 g.setIndex(attr(o.indices,1))
 if(o.uv)g.setAttribute('uv',attr(o.uv,2))
 if(o.edge){
  g.setAttribute('edgeType',attr(o.edge,1));g.setAttribute('baseStone',attr(o.anchor||o.positions))
 }
 if(o.fields)g.setAttribute('soil',attr(o.fields))
 if(o.pressure)g.setAttribute('imprint',attr(o.pressure,2))
 if(o.anchor){
  const pos=g.attributes.position
  g.setAttribute('position',g.attributes.baseStone);g.computeVertexNormals();g.setAttribute('position',pos)
 }else g.computeVertexNormals()
 return g
}
export async function scan(name,channel='Diffuse'){
 const k=name+'-'+channel
 if(cache.has(k))return cache.get(k)
 const map=await new T.TextureLoader().loadAsync('data:image/jpeg;base64,'+media[k+'.jpg'])
 map.wrapS=map.wrapT=T.RepeatWrapping
 if(channel==='Diffuse'||channel==='Color')map.colorSpace=T.SRGBColorSpace
 map.anisotropy=6;cache.set(k,map)
 while(cache.size>(globalThis.location?.hash==='#hof'?44:15)){const key=cache.keys().next().value;cache.get(key).dispose();cache.delete(key)}
 return map
}
export function sampler(image){
 const c=document.createElement('canvas'),s=c.width=c.height=512
 const ctx=c.getContext('2d');ctx.drawImage(image,0,0,s,s)
 const pixels=ctx.getImageData(0,0,s,s).data
 return (u,v)=>pixels[4*((Math.floor(u*s)&511)+((Math.floor((1-v)*s)&511)<<9))]/255
}
export async function reliefStone(c,o,sun){
 const stone=lithology[c.rock],{data:source,drop}=await takeMaps(stone.map)
 try{
 const g=geometry(o),p=o.positions,n=g.attributes.normal.array,axes=new Float32Array(p.length),climate=axes.slice(),bio=new Float32Array(p.length/3*4)
 const N=noise(c.seed),cliff=c.mode==='cliff'
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2],Y=n[i+1],a=n[i]**4,b=Y**4,d=n[i+2]**4,S=1/(a+b+d||1)
  axes.set([a*S,b*S,d*S],i)
  const drift=N(x*1.6+z,y*1.8),fine=N(5*x+3*z,5*y),stain=N(x*6+z*2,y*.64)
  const drip=clamp(.27+.67*stain+.24*drift+.12*fine)
  const base=clamp(1-y/(cliff?1.6:c.height*.4)),cap=cliff?smooth(c.height*.64,c.height*.88,y):0
  const wet=clamp(.16+base*.76+.36*drip+.19*drift)
  const mask=.32*Y+.23*drift+.21*fine+.23*drip+.17*base+.23*cap+c.moss*.82-.84
  const moss=c.moss?smooth(-.11,.25,mask)*smooth(-.66,-.16,Y)*smooth(0,.15,c.moss):0
  const cavity=clamp(.8+.24*Y+.115*fine-.22*base-.07*drip)
  climate.set([moss,cavity,wet],i)
  bio.set([drip,clamp(mask+.43),clamp(.46+.44*fine),clamp(.51+.28*drift+.21*fine)],i/3*4)
 }
 g.setAttribute('axes',attr(axes));g.setAttribute('rest',attr(p.slice()))
 g.setAttribute('climate',attr(climate));g.setAttribute('bio',attr(bio,4))
 const material=inspectMaterial(c,source.maps,uniform(c.wet),uniform(sun),waterEvents())
 material.addEventListener('dispose',drop)
 return new T.Mesh(g,material)
 }catch(e){drop();throw e}
}
export async function groundSkin(c){
 const [label,name,depth,press,cover,tint]=soils[c.style],snow=c.style==='snow',ice=snow||c.style==='sand'
 const main=await scan(name),norm=await scan(name,'nor_gl'),rel=await scan(name,'Displacement')
 const other=ice?name:c.style==='forest'?'forest_leaves_03':c.style==='leaves'?'forest_ground_04':'brown_mud_02'
 const B=await scan(other),Bnorm=await scan(other,'nor_gl')
 const soil=attribute('soil','vec3'),mat=new T.MeshStandardNodeMaterial()
 const xy=vec2(positionLocal.x,positionLocal.z.negate()).div(2.1)
 const broad=texture(rel,xy.mul(.163).add(.094)).r,macro=texture(rel,vec2(xy.y.negate(),xy.x).mul(.071)).r
 const uv0=xy.add(vec2(broad.sub(.5),macro.sub(.5)).mul(.064))
 // Surface projection is in metres. Clamp parallax to the last few millimetres
 // on oblique views and keep the pressure field fixed in world coordinates.
 const toEye=cameraPosition.sub(positionWorld),near=toEye.length().smoothstep(.59,4.71).oneMinus()
 const vdir=toEye.normalize(),sight=vec2(vdir.x,vdir.z.negate()).div(vdir.y.abs().max(.39))
 const step=sight.mul(near).mul(snow?.00097:.00397)
 const first=texture(rel,uv0).r.sub(.5)
 const middle=texture(rel,uv0.add(step.mul(first))).r.sub(.5)
 const coord=uv0.add(step.mul(first.add(middle).mul(.5)))
 const second=vec2(coord.y.negate(),coord.x).mul(1.43).add(.273)
 const N=texture(norm,coord).xy.mul(2).sub(1),M=texture(Bnorm,second).xy.mul(2).sub(1)
 const relief=texture(rel,coord).r,detail=texture(rel,coord.mul(5.2)).r
 const s=soil.x.mul(.72).add(relief.mul(.42)).add(detail.mul(.19)).smoothstep(.42,.93)
 const wear=soil.y.add(detail.sub(.52).mul(.137)).add(relief.sub(.5).mul(.405)).smoothstep(.036,.863)
 const mask=ice?s.mul(.44):c.style==='meadow'?wear.max(s.oneMinus().mul(.428)):c.style==='field'?s.mul(.32):s.mul(.69)
 const color=mix(texture(main,coord).rgb,texture(B,second).rgb,mask)
 const grain=texture(norm,coord.mul(5.2)).xy.mul(2).sub(1)
 const dry=mix(N,vec2(M.y,M.x.negate()),mask).mul(.76).add(grain.mul(.29))
 const print=c.marked?attribute('imprint','vec2'):vec2(0,0)
 const pool=print.y.smoothstep(.21,.93)
 const puddle=soil.z.smoothstep(.71,.96).mul(relief.oneMinus().smoothstep(.25,.68)).max(pool)
 const b=dry.mul(float(1).sub(puddle.mul(.81))).mul(snow?.23:.87)
 const micro=mix(normalLocal.add(vec3(b.x,0,b.y.negate())).normalize(),vec3(0,1,0),pool.mul(.914)).normalize()
 mat.normalNode=transformNormalToView(micro)
 const drop=float(1).sub(soil.z.mul(snow?.17:.48)).mul(float(1).sub(soil.y.mul(.18)))
 const tone=color.mul(vec3(...tint)).mul(drop).mul(detail.mul(.566).add(.723)).mul(broad.mul(.264).add(.862)).mul(macro.mul(.403).add(.816))
 const trail=soil.y.smoothstep(.04,.77)
 const rich=c.style==='meadow'?tone.mul(mix(vec3(.91,1.38,.47),vec3(1.43,1.26,1.05),trail)):
 c.style==='forest'?mix(tone.mul(vec3(.82,.88,.72)),tone.mul(vec3(.65,1.27,.42)),soil.x.smoothstep(.53,.87).mul(trail.oneMinus())):tone
 mat.colorNode=snow?mix(vec3(.54,.65,.79),vec3(.95,.976,.998),relief.mul(.7).add(detail.mul(.25))).mul(drop):
 mix(rich,rich.mul(vec3(.64,.77,.81)).add(.005),puddle)
 mat.colorNode=mat.colorNode.mul(print.x.mul(snow?-.113:-.139).add(1)).mul(pool.mul(-.326).add(1))
 if(c.marked){
  const sludge=soil.x.negate().add(detail.sub(.5).mul(.239)).smoothstep(.088,.77)
  const mud=texture(await scan('brown_mud_02'),coord.mul(.879)).rgb.mul(vec3(.78,.654,.51)).mul(drop)
  const n=texture(await scan('brown_mud_02','nor_gl'),coord.mul(.879)).xy.sub(.5)
  const slip=normalLocal.add(vec3(n.x,0,n.y.negate()).mul(pool.oneMinus().mul(1.63))).normalize()
  mat.normalNode=transformNormalToView(mix(micro,slip,sludge).normalize())
  mat.colorNode=mix(mat.colorNode,mud,sludge)
 }
 mat.roughnessNode=mix(float(.89).sub(soil.z.mul(snow?.142:.32)).sub(puddle.mul(snow?.11:.42)),float(.113),pool)
 mat.aoNode=relief.mul(.37).add(.64)
 return {mat,read:sampler(rel.image)}
}
function data(bytes,w,h){
 const tex=new T.DataTexture(bytes,w,h,T.RGBAFormat)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;tex.anisotropy=4;return tex
}
export async function stonework(c,raw){
 const {w,h,field,normal}=raw,skin=data(field,w,h),nMap=data(normal,w,h),rock=lithology[c.rock]
 const color=await scan(rock.map),n=await scan(rock.map,'nor_gl'),nap=await scan('Moss001','Color'),lichen=await scan('lichen_rock')
 const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
 mat.userData.own=[skin,nMap]
 if(!c.batch){
  const flat=attribute('baseStone','vec3')
  const d=cameraPosition.sub(flat).length()
  mat.positionNode=mix(positionLocal,flat,d.smoothstep(2.4,11.8))
 }
 const baseUV=uv(),side=attribute('edgeType','float')
 const shift=c.batch&&!['gate','ruin'].includes(c.style)?float(instanceIndex).mul(.618034).fract():float(0)
 const project=q=>vec2(q.x.div(c.width).add(.5).add(shift),q.y.div(c.height))
 let u=baseUV
 if(!c.batch){
  // One extra height lookup for the missing millimetres of recess. The
  // coarse block shape and all silhouettes remain geometry.
  const dv=cameraPosition.sub(positionWorld),v=dv.normalize(),N=normalLocal
  const toEye=vec2(v.x.mul(N.z).sub(v.z.mul(N.x)),v.y)
  const relief=texture(nMap,project(baseUV)).a.sub(.54)
  const weight=dv.length().smoothstep(2,9).oneMinus().mul(side.oneMinus()).mul(.015)
  u=baseUV.add(toEye.mul(weight).mul(relief))
 }
 const screen=project(u)
 const lattice=texture(skin,screen),joint=texture(nMap,screen),curve=joint.xy.mul(2).sub(1)
 const grit=texture(n,u.div(1.08)).xy.mul(2).sub(1)
 const pattern=u.div(1.68).add(lattice.g.mul(.342)).add(shift)
 const stain=texture(lichen,u.div(1.27)),vary=lattice.b
 const cloud=texture(lichen,u.div(3.35).add(.34)).g
 const growth=float(c.moss*.54).add(cloud.mul(1.34)).add(normalLocal.y.max(0).mul(.32)).add(vary.mul(.44)).add(lattice.a.oneMinus().mul(.32)).sub(positionLocal.y.mul(.039)).add(stain.g.mul(.95)).smoothstep(.83,1.14).mul(Math.min(1,c.moss*6))
 const dust=texture(color,u.div(.57)).rgb
 const mortar=vec3(.069,.052,.04).mul(vary.mul(.67).add(.22)).mul(dust.mul(5.2).add(.51))
 const stria=texture(color,u.mul(vec2(.26,.65)).add(shift)).rgb
 const stratum=mix(vec3(.77,.85,.96),vec3(1.18,1.02,.86),lattice.g.smoothstep(.15,.83))
 const stone=texture(color,pattern).rgb.mul(vec3(...rock.tint)).mul(lattice.g.mul(.75).add(.72)).mul(vary.add(.45)).mul(stratum).mul(stria.mul(1.92).add(.75))
 const hue=c.rock==='granite'?vec3(.76,.79,.87):c.rock==='slate'?vec3(2.42,2.52,2.71):c.rock==='gohrisch'?vec3(1.11,1.36,1.43):vec3(1.39,1.23,1.13)
 const base=mix(mortar,stone,lattice.x).mul(float(1).sub(float(c.wet).mul(.52))).mul(hue)
 const mottled=mix(base,stain.rgb,stain.g.smoothstep(.061,.208).mul(.49))
 mat.colorNode=mix(mottled,texture(nap,u.div(.57)).rgb.mul(vec3(.56,.74,.28)),growth)
 const contact=joint.z.mul(.55).add(.45)
 mat.colorNode=mat.colorNode.mul(contact).mul(positionLocal.y.smoothstep(.0,.32).mul(.29).add(.71))
 mat.aoNode=lattice.a.mul(.29).add(.71).mul(joint.z)
 mat.roughnessNode=float(.92-c.wet*.38).add(growth.mul(.085))
 const xy=curve.mul(c.batch?.84:.76).add(grit.mul(.39)).mul(side.mul(-.17).add(1))
 mat.normalNode=normalMap(vec3(xy,.88).normalize().mul(.5).add(.5))
 return mat
}
export async function sea(foam,scale){
 const a=await scan('sand_02','nor_gl'),n=texture(a,positionLocal.xz.mul(vec2(.077,.34))).xy.sub(.5)
 const m=texture(a,positionLocal.zx.mul(vec2(.19,.035))).xy.sub(.5)
 const q=n.add(m.mul(.53)).mul(.52)
 const mat=new T.MeshStandardNodeMaterial({roughness:.235})
 mat.normalNode=transformNormalToView(vec3(q.x,1,q.y).normalize())
 mat.userData.own=foam?[foam]:[]
 const contact=foam?texture(foam,positionLocal.xz.mul(vec2(...scale)).add(.5)).r.mul(1.34):attribute('surf','float')
 const surf=contact.add(q.x.mul(1.93)).add(q.y.mul(1.4))
 mat.colorNode=mix(mix(vec3(.008,.066,.094),vec3(.034,.229,.218),surf.smoothstep(.07,.67)),vec3(.61,.74,.69),surf.smoothstep(.69,1.09))
 return mat
}
