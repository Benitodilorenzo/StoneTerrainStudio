import * as T from 'three/webgpu'
import {dFdx,dFdy,normalLocal,positionLocal,transformNormalToView,vec2,vec3,texture,float,mix,attribute,normalWorldGeometry} from 'three/tsl'
import {scan,attr} from './naturlicht.mjs'
import {lithology} from './rock.mjs'
import {noise,smooth,clamp} from './reliefraum.mjs'

// Stable cavity and moisture values over geological distances. Compute once
// on the original shape. Every regular LOD refers to the same vertex stream.
export function climate(c,g,grid=true){
 const p=g.attributes.position.array,n=g.attributes.normal.array,I=g.index.array,V=p.length/3
 const env=new Float32Array(p.length),N=noise(c.seed+149),M=noise(c.seed-129)
 const count=new Uint16Array(V),shade=new Float32Array(V)
 function pair(i,j){
  const k=i*3,t=j*3,a=p[t]-p[k],b=p[t+1]-p[k+1],d=p[t+2]-p[k+2],len=Math.hypot(a,b,d)
  if(len<.00001)return
  shade[i]+=Math.max(0,(a*n[k]+b*n[k+1]+d*n[k+2])/len)
  count[i]++
 }
 for(let i=0;i<I.length;i+=3){
  const a=I[i],b=I[i+1],d=I[i+2]
  pair(a,b);pair(b,a);pair(b,d);pair(d,b);pair(d,a);pair(a,d)
 }
 for(let i=0;i<V;i++){
  const k=i*3,x=p[k],y=p[k+1],z=p[k+2],r=i%83,f=Math.floor(i/83)
  let bowl=0
  if(grid&&f<631&&r<74){
   // Walk a coarse horizon on either side of the cut and up the cliff.
   for(const [a,b] of [[-1,0],[1,0],[0,1],[1,1],[-1,1]]){
    let h=0
    for(const step of [2,6,12]){
     const col=f+a*step,row=r+b*step
     if(col<0||col>630||row>78)continue
     const j=(col*83+row)*3,dx=p[j]-x,dy=p[j+1]-y,dz=p[j+2]-z
     h=Math.max(h,(n[k]*dx+n[k+1]*dy+n[k+2]*dz)/Math.max(.05,Math.hypot(dx,dy,dz)))
    }
    bowl+=h*.2
   }
  }
  const ao=clamp(1.05-.96*bowl-1.42*shade[i]/(count[i]||1),.29,1)
  const drip=.5+.4*N((x+.38*z)*.214+.016*y,.037*y)+.21*M(x*.072-z*.03,y*.05)
  const weather=.49+.38*M(x*.061+z*.051,y*.07)+.18*N(x*.429,y*.317)+.36*(1-ao)
  env[k]=ao;env[k+1]=clamp(drip);env[k+2]=clamp(weather)
 }
 g.setAttribute('exposure',attr(env))
 return g
}
const hue={
 gneiss:[.92,.93,.95],granite:[.95,.94,.91],chalk:[1.23,1.21,1.12],limestone:[1,.986,.899],dolomite:[.981,.91,.816],
 rhyolite:[1.21,.827,.67],tuff:[1.02,.86,.696],basalt:[.52,.605,.68],slate:[.796,.869,.95],gohrisch:[1.32,.82,.502],sandstone:[1.25,.931,.668],quartzite:[1.12,1.096,1.01]
}
export async function shoreMaterial(c,small=false){
 const rock=lithology[c.rock],white=c.rock==='chalk',slab=c.rock==='slate',basalt=c.rock==='basalt'
 const green=small&&c.style==='gorge'||['dolomite','limestone','gohrisch','tuff'].includes(c.rock)
 const [stone,N1,splits,N2,aerial,lichen,lichen2,bedding,moss]=await Promise.all([
  scan(rock.map),scan(rock.map,'nor_gl'),scan('marble_cliff_06'),scan('marble_cliff_06','nor_gl'),
  scan('aerial_rocks_04'),scan('mossy_rock'),scan('lichen_rock'),scan('cliff_side'),scan('Moss001','Color')
 ])
 const v=attribute('exposure','vec3'),ao=v.r,stain=v.g,damage=v.b
 const p=positionLocal,sm=normalLocal.normalize(),grad=dFdx(p).cross(dFdy(p))
 const sharp=grad.mul(grad.dot(sm).sign()).normalize()
 const normal=mix(sm,sharp,small?.54:white?.31:basalt?.81:.59).normalize()
 // Projection axes are derived from the rest normal, independent of the
 // simplified triangle and the direction of view.
 const q=sm.abs().pow(3.88).add(.0001),w=q.div(q.x.add(q.y).add(q.z))
 const tri=(map,t)=>texture(map,t.zy).rgb.mul(w.x).add(texture(map,t.xz).rgb.mul(w.y)).add(texture(map,t.xy).rgb.mul(w.z))
 const detail=(tex,a)=>{
  const x=texture(tex,a.zy).xy.sub(.5),y=texture(tex,a.xz).xy.sub(.5),z=texture(tex,a.xy).xy.sub(.5)
  return vec3(0,x.y,x.x).mul(w.x).add(vec3(y.x,0,y.y).mul(w.y)).add(vec3(z,0).mul(w.z))
 }
 const P=p.mul(small?1.69:1)
 const cf=texture(bedding,vec2(P.x.add(P.z.mul(.241)).mul(.0183),P.y.mul(.0218))).rgb
 const tilt=slab?.147:white?.012:green?.019:.128
 const bent=vec3(P.x.add(P.y.mul(basalt?.039:-.079)),P.y.add(P.x.mul(tilt)).add(P.z.mul(.071)),P.z)
 const wall=bent.div(slab?15.7:basalt?10.3:19.2).add(cf.b.mul(.41))
 const fract=tri(splits,wall)
 const coarse=tri(bedding,bent.mul(vec3(.0295,slab?.085:.036,.031)))
 const grit=tri(stone,P.div(rock.tile*1.35)),speck=tri(lichen,P.mul(.254))
 const lichenSmall=tri(lichen2,P.mul(.866))
 const stainField=texture(lichen2,vec2(P.x.add(P.z.mul(.483)).mul(.098),P.y.mul(.012))).rgb
 const seam=coarse.r.mul(1.4).add(fract.b.mul(1.24)).add(cf.r.mul(.61))
 const trail=stain.mul(.71).add(stainField.g.mul(1.32)).add(coarse.b.mul(.38)).smoothstep(.42,.91)
 const plane=normal.y.smoothstep(.35,.887)
 // Salt spray strips the toes and summits of offshore rocks. Growth
 // gathers in sheltered shoulders, rather than forming a flat green lid.
 const salt=small?float(1):p.y.smoothstep(.55,Math.min(16,c.height*.207)).mul(.72).add(.28)
 const growth=normal.y.mul(.426).add(plane.mul(.147)).add(trail.mul(.161)).add(speck.g.mul(.574)).add(damage.mul(.286)).add(ao.oneMinus().mul(.372)).add(lichenSmall.g.mul(.346))
 const biomass=growth.add(c.moss*.202).add(green?.097:0).smoothstep(white?.611:.739,white?.828:1.04).mul(Math.min(1,c.life*2.7)).mul(salt)
 const canopy=tri(aerial,P.mul(.0317)).rgb
 const heath=canopy.mul(vec3(.434,.799,.229)).add(vec3(.017,.039,.005)).mul(speck.g.add(.706))
 const wetfoot=small?positionLocal.y.smoothstep(.02,.84).oneMinus():positionLocal.y.smoothstep(.36,4.14).oneMinus()
 const wet=wetfoot.mul(.66).add(trail.mul(.683*c.wet)).add(c.wet*.18).clamp()
 const patina=damage.mul(.47).add(speck.g.mul(.81)).add(lichenSmall.g.mul(.47))
 const mossVote=patina.add(trail.mul(.154)).add(normal.y.mul(.23)).add(c.moss*.617)
 const cover=mossVote.smoothstep(.855,1.126).mul(salt).mul(white?.088:Math.min(1,c.moss*3.1)).mul(normal.y.smoothstep(-.7,-.06))
 const nap=tri(moss,P.mul(.458))
 const carpet=nap.mul(vec3(.678,.973,.489)).mul(speck.r.mul(2.33).add(.533))
 const tonal=fract.dot(vec3(.23,.61,.16)).mul(.294).add(.068)
 const coarsegrey=coarse.dot(vec3(.28,.61,.11))
 const grain=grit.dot(vec3(.28,.61,.11))
 const body=tonal.add(coarsegrey.mul(.63)).add(grain.mul(.46)).mul(damage.mul(.58).add(.687))
 const fold=bent.y.mul(slab?2.16:.646).add(coarse.r.mul(1.17)).add(cf.b.mul(2.18)).sin()
 const bed=fold.abs().smoothstep(.024,.218).mul(slab?.288:.065).add(slab?.712:.935)
 const matrix=white?body.mul(.44).add(.425):body.mul(bed).mul(slab?.85:1)
 const stoneGrey=vec3(...hue[c.rock]).mul(matrix).mul(seam.mul(.588).add(.746))
 const base=stoneGrey.mul(trail.mul(-.289).add(1.094))
 const fleck=lichenSmall.g.mul(1.43).add(speck.g.mul(.72)).add(damage.mul(.17)).smoothstep(.346,.639).mul(.57*c.wear)
 const mineral=mix(base,speck.mul(vec3(1.14,1.142,1.053)),fleck)
 const exposed=mix(mineral,carpet,cover)
 const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
 mat.colorNode=mix(exposed,heath,biomass).mul(ao.mul(.721).add(.279)).mul(wet.mul(-.577).add(1))
 mat.roughnessNode=float(.861).sub(wet.mul(.457)).add(cover.mul(.16)).add(biomass.mul(.216)).clamp(.238,.99)
 mat.aoNode=ao.mul(seam.mul(.537).add(.687).clamp(.57,1))
 const normals=detail(N1,P.div(rock.tile*1.35)).mul(1.418).add(detail(N2,wall).mul(white?.4:1.961))
 mat.normalNode=transformNormalToView(normal.add(normals).normalize())
 return mat
}
// Angular gradient referenced to the sun in world space.
export function coastalSky(s){
 const V=normalWorldGeometry.normalize(),level=V.y.smoothstep(-.021,.597)
 const haze=V.dot(vec3(s.x,s.y,s.z)).max(0),glow=haze.pow(14),disc=haze.pow(514)
 const air=mix(vec3(.98,.995,1.046),vec3(.228,.421,.698),level)
 return air.add(vec3(.892,.661,.381).mul(glow)).add(vec3(1.24,1.03,.86).mul(disc))
}

