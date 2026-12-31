import {anchor} from './anchor.mjs'
import {mossRelief} from './relief.mjs'
import {waterTypes,droplets} from './water.mjs'
import * as T from 'three/webgpu'
import {texture, vec2, dFdx,dFdy, attribute, float, vec3, vec4, modelViewMatrix, mix, dot, transformNormalToView, normalLocal, positionLocal, Fn} from 'three/tsl'
import {lithology} from './rock.mjs'

// A reusable material layer. No sky, shadow pipeline or scene lighting here.
export function stoneSurface(cfg,maps,wet,localSun,events) {
 const {tile,tint}=lithology[cfg.rock]
 const ref=maps.surface?anchor(maps.surface,cfg,!!events):null
 const local=ref?.p??positionLocal
 const coord=(ref?.base??attribute('rest','vec3')).div(tile)
 const weights=ref?.weights??attribute('axes','vec3')
 const climate=ref?.climate??attribute('climate','vec3')
 const bio=ref?.bio??attribute('bio','vec4'),drip=bio.x,rind=bio.y,oxide=bio.z,green=bio.w
 const N=ref?.N??normalLocal.normalize(),restUV=local.div(.45)
 // Weight continuity across a joint matters more than a hard switch
 // between projections. Average the normal before testing alignment.
 const aligned=dot(N.abs(),weights.sqrt()).smoothstep(.24,.87)
 // Sub-centimetre cavities in exposed mineral also respond to view angle.
 // The depth bake uses true mesh relief. The small residual is near-only.
 const stoneUV=events?mossRelief(maps.Displacement,coord,N,weights,
   float(1).sub(climate.x).mul(aligned),tile,.0065,2048,local):coord
 const X=stoneUV.zy,Y=stoneUV.xz,Z=stoneUV.xy
 // Sample gradients at rest. The discontinuities of the ray march must not
 // make the sampler choose a coarse mip in a sharply resolved crack.
 const sample=(t,uv,base,s)=>texture(t,uv.mul(s)).grad(dFdx(base).mul(s),dFdy(base).mul(s))
 const tri=(t,scale=1)=>sample(t,X,coord.zy,scale).mul(weights.x)
   .add(sample(t,Y,coord.xz,scale).mul(weights.y)).add(sample(t,Z,coord.xy,scale).mul(weights.z))
 const albedo=tri(maps.Diffuse).rgb
 const micro=tri(maps.Displacement,5.63).r,mask=tri(maps.Displacement,2.38).r
 const arm=tri(maps.arm)
 // The moss follows the final, displaced surface. A per-face projection
 // mask would split the pattern along individual triangle edges.
 const powN=N.abs().pow(2.45).add(.013)
 const mw=powN.div(powN.x.add(powN.y).add(powN.z).max(.00001))
 const q=events?mossRelief(maps.napDisplacement,restUV,N,mw,climate.x.mul(aligned),.45,.0028,1024,local):restUV
 // Derivatives of the unshifted projection avoid long filter streaks
 // across occlusion steps, even when the camera brushes the surface.
 const leaf=(map,uv,base)=>texture(map,uv).grad(dFdx(base),dFdy(base))
 const plant=map=>leaf(map,q.zy,restUV.zy).mul(mw.x).add(leaf(map,q.xz,restUV.xz).mul(mw.y)).add(leaf(map,q.xy,restUV.xy).mul(mw.z))
 const tuft=plant(maps.napDisplacement).r
 const surface=(map,metres)=>{
  const p=local.div(metres)
  return texture(map,p.zy).mul(mw.x).add(texture(map,p.xz).mul(mw.y)).add(texture(map,p.xy).mul(mw.z))
 }
 // Three strata share the same parallax solution. Rotating the shorter
 // fibres prevents the twig pattern reappearing at a fixed repeat distance.
 const carpet=plant(maps.napColor).rgb
 const rotate=(uv,c,s)=>vec2(uv.x.mul(c).sub(uv.y.mul(s)),uv.x.mul(s).add(uv.y.mul(c)))
 function fibre(c,s,offset){
  const read=(uv,d)=>leaf(maps.napColor,rotate(uv,c,s).add(offset),rotate(d,c,s)).rgb
  return read(q.zy,restUV.zy).mul(mw.x).add(read(q.xz,restUV.xz).mul(mw.y)).add(read(q.xy,restUV.xy).mul(mw.z))
 }
 const shoots=fibre(1.37,1.52,vec2(.327,.69))
 const fuzz=fibre(-3.85,2.77,vec2(.131,.493))
 const patches=mask.mul(.45).add(tuft.mul(.29)).add(green.mul(.43)).add(drip.mul(.14)).smoothstep(.43,.86)
 // Choosing the upper fibres by their height keeps tiny distinct leaves in
 // the foreground instead of double-exposing two high-frequency photographs.
 const tipMask=shoots.g.sub(carpet.g).mul(.92).add(patches.mul(.77)).add(tuft.mul(.34)).smoothstep(.31,.77)
 const veil=fuzz.g.sub(shoots.g).add(float(1).sub(climate.x).mul(.26)).smoothstep(.065,.48)
 // A continuous camera falloff avoids triangular steps in the layer mix.
 const macro=events?float(1).sub(modelViewMatrix.mul(vec4(local,1)).z.abs().smoothstep(.18,.89)):float(0)
 const nap=mix(mix(carpet,shoots,tipMask),fuzz,veil.mul(.62).add(.036).add(macro.mul(.26)).min(1))
 // Fine leaflets are fixed in the surface frame. Keep the small clusters
 // independent of the inter-tuft occlusion trace at grazing angles.
 // Use an independent oblique basis for the smallest leaves. A planar
 // projection flattening on a sharp ledge cannot flatten all layers.
 const basisX=vec3(.8,0,.6),basisY=vec3(-.36,.8,.48),basisZ=vec3(-.48,-.6,.64)
 const rotate3=v=>vec3(dot(v,basisX),dot(v,basisY),dot(v,basisZ))
 const ap=rotate3(local).div(.064),bw=rotate3(N).abs().pow(2)
 const ax=texture(maps.sprigs,ap.zy),ay=texture(maps.sprigs,ap.xz),az=texture(maps.sprigs,ap.xy)
 const buds=ax.mul(bw.x).add(ay.mul(bw.y)).add(az.mul(bw.z))
 const deepGreen=nap.g.sub(nap.r).smoothstep(-.018,.047)
 const fringe=climate.x.add(micro.sub(.5).mul(.82)).add(mask.sub(.5).mul(.42))
   .add(tuft.sub(.5).mul(.76)).add(deepGreen.sub(.5).mul(.21))
 const red=cfg.rock==='gohrisch'
 const moss=fringe.add(shoots.g.sub(fuzz.r).mul(.33)).add(buds.b.sub(.49).mul(.44).mul(macro)).smoothstep(red?.135:.17,red?.81:.66).mul(climate.x.smoothstep(.02,.38))
 const dampEdge=fringe.smoothstep(.06,.32).mul(climate.x.smoothstep(.005,.15))
 const type=waterTypes[cfg.rock]
 const spray=droplets(events,N,local)
 // Wetting first darkens the porous matrix. Glints form late, predominantly in sheltered pits.
 const retention=climate.z.mul(.34).add(drip.mul(.14)).add(float(1).sub(arm.r).mul(.32)).add(float(1).sub(mask).mul(.16)).add(N.y.max(0).mul(.10))
 const soak=wet.mul(retention.add(.64)).mul(micro.sub(.5).mul(.26).add(1)).clamp(0,1)
 const moisture=soak.max(spray.amount)
 const film=soak.smoothstep(.40,1).mul(type.film).max(spray.amount.mul(spray.amount).mul(.88)).mul(float(1).sub(moss.mul(.84)))
 const weather=cfg.rock==='granite'?vec3(.67,.75,.86):vec3(1,.98,.94)
 const qband=local.y.add(local.x.mul(.39)).add(local.z.mul(.16)).mul(15).add(micro.mul(3)).add(mask.mul(2)).sin()
 const band=cfg.rock==='gneiss'?qband.mul(.41).add(1):cfg.rock==='slate'?local.y.add(local.x.mul(.29)).mul(152).add(micro).sin().mul(.15).add(.9):cfg.rock==='quartzite'?qband.abs().oneMinus().smoothstep(.76,1).mul(.86).add(1):cfg.rock==='tuff'?micro.smoothstep(.22,.56).mul(.48).add(.56):1
 const matrix=albedo.mul(band).mul(vec3(...tint)).mul(micro.mul(.73).add(.62)).mul(weather)
 // The damp mineral rind extends beyond the leaf boundary. A low-frequency
 // iron/mineral phase and micro inclusions break up otherwise bare faces.
 const scan=surface(maps.lichen,1.26).rgb
 const fleck=scan.g.mul(.81).add(scan.b.mul(.19))
 const pale=fleck.smoothstep(.041,.15)
 const hair=tri(maps.Displacement,17.6).r
 const rust=oxide.mul(.65).add(hair.mul(.46)).add(micro.mul(.37)).smoothstep(.52,.98)
 const mineral=mix(vec3(.79,.91,1.02),vec3(1.11,.94,.76),rust)
 const leach=drip.mul(.82).add(mask.mul(.35)).add(hair.mul(.15)).smoothstep(.42,.99)
 // Fine pores in millimetre-scale patches. The map is reused in local
 // metres and mip filtered, so changing camera distance cannot rescale grain.
 const grit=surface(maps.Displacement,.079).r
 const grainSize={gohrisch:.063,granite:.158,limestone:.102,sandstone:.086}[cfg.rock]??lithology[cfg.rock].grain
 const gp=local.div(grainSize)
 const gx=texture(maps.grain,gp.zy),gy=texture(maps.grain,gp.xz),gz=texture(maps.grain,gp.xy)
 const grain=gx.mul(mw.x).add(gy.mul(mw.y)).add(gz.mul(mw.z))
 const unflat=v=>v.rg.mul(2).sub(1)
 const dx=unflat(gx),dy=unflat(gy),dz=unflat(gz)
 const grainSlope=vec3(0,dx.y,dx.x).mul(mw.x).add(vec3(dy.x,0,dy.y).mul(mw.y)).add(vec3(dz,0).mul(mw.z))
 const granite=cfg.rock==='granite'
 const sparkle=grain.b.sub(.49).mul(granite?1.27:1.04).sub(grain.a.mul(.6))
 const chips=surface(maps.arm,.137).r
 const pores=float(1).sub(chips).mul(.84).add(grit.mul(-.40).add(.23)).clamp(0,.52)
 const spark=grit.mul(.87).add(hair.mul(.44)).add(mask.mul(.16)).smoothstep(.75,1.04)
 const age=float(cfg.wear)
 const faded=mix(matrix,matrix.mul(vec3(.79,.88,.87)).add(vec3(.026,.019,.011)),age.mul(oxide.mul(.52).add(.23)))
 const deposit=faded.mul(mineral).mul(hair.mul(.51).add(.74)).mul(grit.sub(.47).mul(.86).add(1))
   .add(spark.mul(.014)).mul(float(1).sub(pores.mul(.63))).mul(sparkle.add(1.02).max(.19))
   .mul(mix(vec3(1),vec3(.54,.61,.58),leach))
 const haze=rind.mul(.65).add(green.mul(.12)).add(micro.mul(.28)).add(fleck.mul(.32)).smoothstep(.37,.88)
 const algae=haze.mul(red?.69:.58).max(dampEdge.mul(.80))
 const filmBase=mix(deposit,deposit.mul(vec3(.43,.64,.32)).add(vec3(.009,.021,.005)),algae)
 const crust=pale.mul(haze.mul(.54).add(.18)).mul(oxide.mul(-.53).add(1)).mul(age.mul(.77).add(.54))
 const lichen=scan.mul(vec3(.87,.99,.73)).add(vec3(.038,.048,.03))
 const margin=climate.x.smoothstep(.02,.31).mul(float(1).sub(climate.x.smoothstep(.31,.79)))
 // Ochre and brown remnants are visible through sparse young leaves.
 // A wider, mottled transition keeps red sandstone from meeting bright
 // green along a single line. Zero growth leaves mineral weathering alone.
 const patina=mix(filmBase,lichen.mul(sparkle.mul(.5).add(1)),crust).mul(float(1).sub(pores.mul(.29)))
 const humus=mix(vec3(.065,.046,.024),vec3(.061,.074,.025),patches)
   .mul(shoots.g.mul(2.4).add(fuzz.g.mul(1.15)).add(.47))
 const rooting=dampEdge.mul(.52).add(margin.mul(.47)).mul(hair.mul(.51).add(.65)).clamp(0,1)
 const d=mix(patina,humus,rooting.mul(red?.78:.49)).mul(float(1).sub(margin.mul(.24)))
 // Leaves and needles use the measured spatial scale of the moss scan.
 const vitality=mask.mul(.37).add(micro.mul(.23)).add(green.mul(.55)).smoothstep(.30,.81)
 const under=nap.mul(vec3(.26,.26,.115)).add(vec3(.005,.007,.002))
 const tips=nap.pow(1.09).mul(mix(vec3(.39,.45,.24),vec3(.73,.82,.44),vitality))
   .mul(mix(vec3(1.11,.86,.72),vec3(.91,1,.95),patches))
 const leafLight=mix(vec3(.48,.65,.25),vec3(.94,1.05,.48),buds.a)
   .mul(buds.b.mul(1.48).add(.31))
 const baseTint=mix(under,tips,climate.x.mul(.95).add(tuft.mul(.53)).sub(margin.mul(.27)).smoothstep(.38,1.08)).mul(tuft.mul(1.33).add(.29))
 const mossBase=mix(baseTint,baseTint.mul(leafLight).add(leafLight.mul(.026)),macro.mul(.81))
 const slope=(uv,base,s,map)=>sample(map,uv,base,s).xy.mul(2).sub(1)
 function perturb(scale,map=maps.nor_gl) {
  const x=slope(X,coord.zy,scale,map),y=slope(Y,coord.xz,scale,map),z=slope(Z,coord.xy,scale,map)
  return vec3(0,x.y,x.x).mul(weights.x).add(vec3(y.x,0,y.y).mul(weights.y)).add(vec3(z,0).mul(weights.z))
 }
 const stoneGrain=grainSlope.mul(age.mul(.21).add(.53)).add(perturb(1).mul(.91)).add(perturb(8.43).mul(.52))
   .add(perturb(41.37).mul(grit.mul(.24).add(.14)))
 const detail=(uv,base)=>leaf(maps.napNormalGL,uv,base).xy.mul(2).sub(1)
 const mx=detail(q.zy,restUV.zy),my=detail(q.xz,restUV.xz),mz=detail(q.xy,restUV.xy)
 const leafy=vec3(0,mx.y,mx.x).mul(mw.x).add(vec3(my.x,0,my.y).mul(mw.y)).add(vec3(mz,0).mul(mw.z))
 const matFibre=perturb(tile/.136,maps.napNormalGL)
 const bx=unflat(ax),by=unflat(ay),bz=unflat(az)
 const sf=vec3(0,bx.y,bx.x).mul(bw.x).add(vec3(by.x,0,by.y).mul(bw.y)).add(vec3(bz,0).mul(bw.z))
 const tipsNormal=basisX.mul(sf.x).add(basisY.mul(sf.y)).add(basisZ.mul(sf.z))
 const vector=mix(stoneGrain,leafy.mul(.9).add(matFibre.mul(.54)).add(tipsNormal.mul(macro).mul(.93)),moss)
 const perturbed=N.add(vector.sub(N.mul(dot(vector,N))).mul(float(1).sub(film.mul(.37)))).add(spray.slope).normalize()
 // Sample the height horizon towards the actual key, allowing shallow highlights to pass between grooves.
 function horizon(uv,L,incidence) {
  const h=texture(maps.Displacement,uv).r
  let occ=float(0)
  for(const dist of [.0014,.004,.010,.021]){
   const facing=incidence.max(.03).mul(dist*tile/.026)
   occ=occ.max(texture(maps.Displacement,uv.add(L.mul(dist))).r.sub(h).sub(facing))
  }
  return occ.smoothstep(.018,.19)
 }
 const facing=dot(N,localSun)
 const shadow=horizon(X,localSun.zy,facing).mul(weights.x).add(horizon(Y,localSun.xz,facing).mul(weights.y)).add(horizon(Z,localSun.xy,facing).mul(weights.z))
 const col=mix(d,mossBase,moss).mul(moisture.mul(-type.dark).add(1)).mul(climate.y.mul(.65).add(.35))
 const roughness=mix(mix(arm.g.mul(.71).add(.23).sub(grain.b.sub(.58).max(0).mul(granite?.58:.19)).add(crust.mul(.10)).clamp(type.dry,.97),.97,moss),.13,film)
 return {color:col,normal:transformNormalToView(perturbed),ao:mix(arm.r,tuft.mul(.67).add(.5),moss).mul(climate.y).clamp(.25,1),roughness,shadow:shadow.mul(facing.smoothstep(0,.15))}
}
export function inspectMaterial(cfg,maps,wet,sun,events) {
 const mat=new T.MeshStandardNodeMaterial()
 const s=stoneSurface(cfg,maps,wet,sun,events)
 mat.colorNode=s.color
 mat.normalNode=s.normal
 mat.roughnessNode=s.roughness
 mat.aoNode=s.ao
 mat.receivedShadowNode=Fn(([visibility])=>visibility.mul(float(1).sub(s.shadow.mul(.82))))
 return mat
}


