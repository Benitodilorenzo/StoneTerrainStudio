// Photogrammetry: colour + occlusion, tangent normal + elevation + roughness.
// Source pairs stay packed. The meshes sample the same calibrated height as
// the shader. UVs are attached to a rest shell and shared across levels.
import * as T from 'three/webgpu'
import {texture,uv,attribute,vec2,vec3,float,mix,positionLocal,normalLocal,normalMap,instanceIndex,cameraPosition,positionWorld,modelWorldMatrixInverse,vec4} from 'three/tsl'
import {scan} from './naturlicht.mjs'
import {rng,clamp,smooth,noise,mix as lerp} from './reliefraum.mjs'
import {lithology} from './rock.mjs'
import {plasterEdges} from './fachwerk.mjs'
import {plates,pigment} from './mauerfarben.mjs'
import {mineralGrain} from './grain.mjs'
import {washedBed} from './flussstein.mjs'
const surfaces={
 rounded:['rock_3',2.86,0,255,[.556,.604,.679]],
 broken:['rock_wall_10',2.45,118,219,[1.55,1.9,2.4]],
 field:['rock_wall_09',1.87,125,216,[1.72,1.98,2.27]],
 slabs:['castle_wall_slates',3.3,94,232,[.49,.53,.58]],
 courses:['castle_wall_varriation',2.05,144,228,[.68,.7,.76]],
 repair:['rock_wall_04',2.86,87,217,[1.11,1.15,1.27]]
}
function tex(raw,w,h,srgb=false){
 const t=new T.DataTexture(raw,w,h,T.RGBAFormat)
 t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4
 if(srgb)t.colorSpace=T.SRGBColorSpace
 t.needsUpdate=true
 return t
}
const packs=new Map()
async function packed(style){
 if(packs.has(style)){const m=packs.get(style);packs.delete(style);packs.set(style,m);return m}
 const [id,size,lo,hi,gain]=surfaces[style],W=1024
 const canvas=document.createElement('canvas');canvas.width=canvas.height=W
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.translate(0,W);ctx.scale(1,-1)
 async function read(k){
  const img=new Image()
  img.src='data:image/jpeg;base64,'+media[id+'-'+k+'.jpg']
  await img.decode()
  ctx.drawImage(img,0,0,W,W)
  return new Uint8Array(ctx.getImageData(0,0,W,W).data.buffer)
 }
 let [base,normal,dis,arm]=await Promise.all(['Diffuse','nor_gl','Displacement','arm'].map(read))
 if(style==='rounded')[base,normal]=washedBed(base,normal,dis,arm,734)
 else for(let i=0;i<base.length;i+=4){
  if(style==='field'||style==='broken')for(let k=i;k<i+3;k++){
   const t=style==='field'?.63:.86
   base[k]=Math.round(base[k]*t+(1-t)*(style==='field'?67:59))
  }
  base[i+3]=arm[i]
  normal[i+2]=clamp((dis[i]-lo)/(hi-lo))*255
  normal[i+3]=arm[i+1]
 }
 const width=base.length/(4*W),A=tex(base,width,W,true),B=tex(normal,width,W)
 const sample=(x,y)=>{
  const X=x*width-.5,Y=y*W-.5,i=Math.floor(X),j=Math.floor(Y)
  const a=(i&(width-1))*4+2,b=((i+1)&(width-1))*4+2,c=(j&1023)*width*4,d=((j+1)&1023)*width*4
  return lerp(lerp(normal[a+c],normal[b+c],X-i),lerp(normal[a+d],normal[b+d],X-i),Y-j)/255
 }
 const result={A,B,size,gain,sample}
 packs.set(style,result)
 if(packs.size>(globalThis.location?.hash==='#hof'?6:2)){const [k,v]=packs.entries().next().value;v.A.dispose();v.B.dispose();packs.delete(k)}
 return result
}
function pair(c){
 const b=c.bond||({house:'mixed',rubble:'field',gate:'courses',ruin:'field',dry:'slabs'})[c.style]
 if(b==='river')return ['rounded','rounded']
 if(b==='field')return c.style==='ruin'?['repair','field']:['field','broken']
 if(b==='slabs')return ['slabs','broken']
 if(b==='courses')return ['courses','slabs']
 return ['broken','repair']
}
const palette={
 granite:[1.23,1.26,1.3],limestone:[1.34,1.4,1.41],chalk:[1.67,1.77,1.88],gneiss:[.93,.99,1.13],
 slate:[.65,.78,.93],basalt:[.55,.65,.76],rhyolite:[1.3,.81,.56],gohrisch:[1.29,.87,.61],
 quartzite:[1.4,1.46,1.66],sandstone:[1.19,.96,.78],tuff:[.88,.75,.6],dolomite:[1.36,1.34,1.26]
}
export async function stoneLayers(c){
 const frame=c.plan?.trim==='frame'
 const [a,b]=pair(c),A=await packed(a),B=await packed(b),river=a==='rounded'
 const rnd=rng(c.seed+1055),X=c.width,H=c.height
 const ratio=clamp((c.block/.39)**.82,.64,1.63)
 const rigid=c.bond==='courses'||c.style==='gate',platy=a==='slabs'
 const ecc=rigid?.47:platy?.67:1
 const AS=(A.size*ratio)*(rigid?1.39:1),BS=B.size*(.81+.21*rnd())*ratio*(platy?.71:1)
 const px=rnd()*3,py=rnd()*4,k0=rnd()*5,k1=rnd()*8
 const dip=(.035+.067*c.wear)*ecc
 const w=Math.min(930,Math.max(164,Math.round(X*61))),h=Math.min(490,Math.max(107,Math.round(H*65)))
 const cells=new Uint8Array(w*h*4),N=noise(c.seed+314),M=noise(c.seed+557)
 // Coherent movement across courses, old repairs and irregular water paths.
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=(i+.5)*X/w-X/2,y=(j+.5)*H/h,k=4*(i+j*w)
  const bed=N(x*.69,y*.67),streak=M(x*3.1+y*.09,y*.39),broken=N(x*7.9,y*4.77)
  const gx=(.64*N(x*.6+3,y*.44)+.27*M(x*.68,y*.78)+.07*broken)*dip
  const gy=(.83*bed+.31*N(x*1.14,y*.7)+.032*broken)*dip
  const patch=.45+.67*M(x*.49,y*.62)+.19*bed+.102*streak+.09*broken+.11*(1-smooth(.11,.76,y))
  const weather=.36+.24*M(x*1.11,y*.86)+.176*streak+.098*broken+.084*N(x*12.82,y*14.1)+.26*(1-smooth(.05,.71,y))
  cells[k]=clamp(.5+gx*3)*255;cells[k+1]=clamp(.5+gy*3)*255
  cells[k+2]=clamp(patch)*255;cells[k+3]=clamp(weather)*255
 }
 // Close the X seam of the field before it repeats on long walls.
 // Clamp the vertical coordinate so damp footings never climb the roof.
 const rim=Math.max(2,Math.round(w*.081))
 for(let i=0;i<rim;i++)for(let j=0;j<h;j++)for(let f=0;f<4;f++){
  const a=(i+j*w)*4+f,b=(w-1-i+j*w)*4+f
  const base=(cells[a]+cells[b])*.5,t=smooth(0,rim,i)
  cells[a]=lerp(base,cells[a],t);cells[b]=lerp(base,cells[b],t)
 }
 const ctrl=tex(cells,w,h)
 ctrl.wrapT=T.ClampToEdgeWrapping
 const range=(c.bond==='river'?.112:c.style==='ruin'?.082:rigid?.049:platy?.058:.074)*Math.sqrt(ratio)*(.71+c.wear*.51)
 const unfiltered=(x,y)=>{
  let i=Math.floor((x/X+.5)*w),j=Math.floor(y*h/H)
  const k=4*((i%w+w)%w+clamp(j,0,h-1)*w)
  x+=(cells[k]/255-.5)/3;y+=(cells[k+1]/255-.5)/3
  const u=A.sample(x/AS*(river?.5:1)+px,y/AS+py),v=river?u:B.sample(-x/BS+k0,y/BS+k1)
  const s=river?0:smooth(.52,.78,cells[k+2]/255+.19*(v-u))
  const amplitude=range*(lerp(u,v,s)-.36)+.009*N(x*2.7,y*3.44)
  return frame?amplitude*(1-.927*smooth(.464,.604,y)):amplitude
 }
 const d=ratio*(c.plan?.037:.021)
 const grout=(x,y)=>unfiltered(x,y)*.4+.15*(unfiltered(x-d,y)+unfiltered(x+d,y)+unfiltered(x,y-d)+unfiltered(x,y+d))
 const rock=lithology[c.rock]
 const [stone,norm,paints,crack]=await Promise.all([scan(rock.map),scan(rock.map,'nor_gl'),plates(),scan('rock_face_04')])
 const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
 mat.userData.own=[ctrl]
 const eyeLocal=modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz
 const flat=attribute('baseStone','vec3'),distance=eyeLocal.sub(flat).length()
 if(!c.batch)mat.positionNode=mix(positionLocal,flat,distance.smoothstep(7.5,23))
 const start=uv(),side=attribute('edgeType','float')
 const dv=eyeLocal.sub(positionLocal),v=dv.normalize(),N3=normalLocal.normalize()
 // Recover the base chart by intersecting the eye ray with the original
 // bed. Small changes of displacement must not drag colour or the moss.
 let uv0=c.batch?start.add(vec2(float(instanceIndex).mul(.619).fract().mul(6),0)):start
 let oblique=vec2(0,0)
 if(!c.batch){
  const uAxis=vec3(N3.z,0,N3.x.negate())
  const dx=flat.dFdx().dot(uAxis),dy=flat.dFdy().dot(uAxis)
  const density=dx.mul(start.dFdx().x).add(dy.mul(start.dFdy().x)).div(dx.mul(dx).add(dy.mul(dy)).max(1e-14)).clamp(-4,4)
  const cosine=v.dot(N3)
  const protect=cosine.smoothstep(.047,.23).mul(side.oneMinus())
  const displacement=positionLocal.sub(flat).dot(N3)
  oblique=vec2(v.dot(uAxis).mul(density),v.y).mul(protect).div(cosine.max(.33))
  uv0=start.sub(oblique.mul(displacement))
 }
 const cm=texture(ctrl,uv0.div(vec2(X,H)).add(vec2(.5,0)))
 const warped=uv0.add(cm.xy.sub(.5).div(3))
 const repeat=vec2(AS*(river?2:1),AS)
 const U=warped.div(repeat).add(vec2(px,py)),V=warped.mul(vec2(-1/BS,1/BS)).add(vec2(k0,k1))
 const near=dv.length().smoothstep(1.43,6.1).oneMinus()
 // Sample the bulk height over a few millimetres. Tiny pores belong in
 // the normal field. They must not shear the whole image at grazing angles.
 const bodyMip=(p,t)=>p.fwidth().mul(t).length().max(11.45).log2()
 const primary=texture(A.B,U).level(bodyMip(U,vec2(river?2048:1024,1024)))
 const secondary=river?primary:texture(B.B,V).level(bodyMip(V,vec2(1024)))
 const choose=river?float(0):cm.b.add(secondary.b.sub(primary.b).mul(.19)).smoothstep(.52,.78)
 let shift=vec2(0,0)
 if(!c.batch){
  const exposed=frame?float(1).sub(uv0.y.smoothstep(.464,.604).mul(.927)):float(1)
  const trace=mix(primary.b,secondary.b,choose).sub(.36)
  shift=oblique.mul(trace).mul(range*.385).mul(near).mul(exposed)
 }
 const ax=U.add(shift.div(repeat)),bx=V.add(shift.mul(vec2(-1/BS,1/BS)))
 const a0=texture(A.A,ax),b0=river?a0:texture(B.A,bx)
 const n1=texture(A.B,ax),n2=river?n1:texture(B.B,bx)
 const depth=mix(n1.b,n2.b,choose),jointAO=mix(a0.a,b0.a,choose)
 const relief=mix(n1.xy.mul(2).sub(1),n2.xy.mul(2).sub(1).mul(vec2(-1,1)),choose)
 const grain=uv0.add(shift).mul(vec2(1.37,1.18)),mineral=texture(stone,grain).rgb
 const low=texture(crack,uv0.mul(vec2(.736,.387)).add(cm.g.mul(.21)))
 const high=texture(crack,grain.mul(3.21))
 const pale=pigment(paints,0,grain.mul(.59))
 const condensation=cm.a.mul(.71).add(low.r.mul(.63)).add(depth.oneMinus().mul(.19))
 const dust=high.g.mul(1.62).add(.9)
 const grow=condensation.add(pale.g.mul(.57)).add(high.g.mul(.68))
 const moss=grow.add(.63*c.moss).add(uv0.y.smoothstep(.03,.52).oneMinus().mul(.15)).smoothstep(.829,1.047).mul(Math.min(1,c.moss*5.1))
 const age=low.g.mul(2.74).add(.71).mul(dust)
 const matrix=mix(a0.rgb.mul(vec3(...A.gain)),b0.rgb.mul(vec3(...B.gain)),choose)
 const cool=cm.a.add(high.r.mul(.52)).smoothstep(.29,.81)
 const tint=c.bond==='river'?mix(vec3(1,.957,.95),vec3(.813,.897,.94),cool):mix(vec3(1,.94,.85),vec3(.62,.81,1.03),cool)
 const hue=vec3(...palette[c.rock])
 const micro=mineral.mul(1.66).add(.89).clamp(.83,1.64)
 const body=matrix.mul(tint).mul(hue).mul(micro).mul(mix(float(1),age,float(c.wear))).mul(1.27)
 const salt=pale.r.mul(.87).add(high.g.mul(.47)).add(cm.a.mul(.044)).smoothstep(.16,.29).mul(c.wear*.69)
 const etched=mix(body,pale.rgb.mul(vec3(.83,.71,.65)),salt)
 const base=mix(etched,pigment(paints,1,grain.mul(.91)).rgb.mul(vec3(.78,.93,.46)),moss)
 // A single mipmapped 512² tile shared with freestanding stones. Its
 // physical scale follows the mineral, independent of the visibility level.
 const mm={gohrisch:.063,granite:.158,limestone:.102,sandstone:.086}[c.rock]??rock.grain??.113
 const point=uv0.add(shift)
 const poreUV=vec2(point.x.mul(.9659).sub(point.y.mul(.2588)),point.x.mul(.2588).add(point.y.mul(.9659))).div(mm)
 const feldspar=poreUV.add(cm.xy.mul(.574)).add(mineral.xy.mul(.016))
 const broad=texture(mineralGrain(),feldspar.mul(1.194))
 const small=texture(mineralGrain(),vec2(feldspar.y.negate(),feldspar.x).mul(2.94))
 const cell=mix(broad,small,.58)
 const fine=dv.length().smoothstep(.41,2.4).oneMinus().mul(moss.mul(-.65).add(1))
 const porous=cell.b.sub(.49).mul(c.rock==='granite'?1.16:.97).sub(cell.a.mul(.55)).mul(fine)
 const earth=positionLocal.y.smoothstep(.005,.43)
 const dry=condensation.mul(.74).add(.29).mul(c.wet)
 const contact=jointAO.mul(.85).add(.26).clamp(.3,1).mul(earth.mul(.42).add(.58))
 const overhang=c.style==='house'&&c.cover!==false?positionLocal.y.smoothstep(H-.68,H).mul(-.39).add(1):float(1)
 // Mineral salts and failed limewash occur in sheltered seams. The edge
 // picks up both chipped grain and water tracks. No mask follows the camera.
 const plaster=c.bond==='courses'||c.style==='ruin'||c.bond==='mixed'
 const film=plaster?cm.a.mul(.85).add(high.g.mul(1.08)).add(jointAO.oneMinus().mul(.36)).add(low.g.mul(.56)).add(cm.b.mul(.31)).sub(uv0.y.smoothstep(.02,.38).oneMinus().mul(.43)).smoothstep(.88,1.028).mul(.84*c.wear):float(0)
 const lime=vec3(.39,.337,.248).mul(dust).mul(age.clamp(.83,1.42))
 let wall=mix(base,lime,film.mul(moss.oneMinus()))
 let infill=float(0),adobe=vec2(0,0),baked=float(1)
 if(frame){
  const grit=await scan('clay_plaster','nor_gl')
  const mask=plasterEdges(c.rack,H)
  mat.userData.own.push(mask)
  const frameAO=texture(mask,uv0.div(vec2(c.rack.perimeter,H))).r.mul(attribute('outside','float'))
  baked=frameAO.mul(-.53).add(1)
  const s=uv0.mul(.41).add(cm.r.mul(.217))
  const coated=pigment(paints,2,s).rgb
  adobe=texture(grit,s).xy.sub(.5)
  const flake=frameAO.mul(.147).add(age.mul(.118)).add(cm.a.mul(.493)).add(high.g.mul(.828)).add(depth.oneMinus().mul(.183)).add(c.wear*.232)
  const damage=flake.smoothstep(.819,.97).mul(.76)
  infill=uv0.y.smoothstep(.498,.568).mul(damage.oneMinus())
  const dust=cm.a.mul(-.436).add(.976).mul(age.mul(.311).add(.761)).mul(high.g.mul(.796).add(.93))
  const clay=mix(coated.mul(vec3(2.07,2.77,3.83)),vec3(.623,.54,.411),float(.521)).mul(dust).mul(baked)
  wall=mix(wall,clay,infill)
 }
 const microColour=porous.mul(infill.mul(-.65).add(1))
 mat.colorNode=wall.mul(microColour.add(1).max(.24)).mul(mix(contact,float(1),infill)).mul(overhang).mul(dry.mul(-.61).add(1))
 mat.aoNode=mix(jointAO,baked,infill).mul(.72).add(.28).mul(earth.mul(.32).add(.68))
 mat.roughnessNode=mix(n1.a,n2.a,choose).mul(.38).add(.547).sub(dry.mul(.46)).add(moss.mul(.13)).clamp(.22,.98)
 const grit=texture(norm,grain.mul(3.92)).xy.mul(2).sub(1)
 const sl=broad.xy.sub(.5).mul(.42).add(vec2(small.y.sub(.5),float(.5).sub(small.x)).mul(.58))
 const microNormal=vec2(sl.x.mul(.9659).add(sl.y.mul(.2588)),sl.y.mul(.9659).sub(sl.x.mul(.2588))).mul(fine).mul(1.07)
 const xy=relief.mul(.89).mul(film.mul(-.48).add(1)).add(grit.mul(.31+c.wear*.29))
 mat.normalNode=normalMap(vec3(mix(xy,adobe.mul(2.05),infill).add(microNormal.mul(infill.mul(-.71).add(1))),.83).normalize().mul(.5).add(.5))
 return {mat,sample:grout,scale:range}
}
