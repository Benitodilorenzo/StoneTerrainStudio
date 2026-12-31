import {float,vec4,dot,Fn,If,Loop,Break,texture,modelWorldMatrixInverse,cameraPosition,positionLocal,dFdx,dFdy} from 'three/tsl'

// Intersect the eye ray with the measured moss height. The coarse cushion
// already exists in the mesh, so the residual march is centred around zero.
// Fade below the texel footprint and clamp grazing angles before tracing.
// Explicit LOD inside the divergent loop keeps derivatives defined on WebGPU.
export function mossRelief(map,uv,N,w,density,tile=.45,metres=.0038,resolution=1024,point=positionLocal){
 return Fn(()=>{
  const eye=modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz
  const gaze=eye.sub(point).normalize()
  const z=dot(gaze,N)
  const footprint=dFdx(uv).length().max(dFdy(uv).length()).mul(resolution)
  const lod=footprint.max(1).log2().clamp(0,6)
  const fade=float(1).sub(footprint.smoothstep(2.7,7)).mul(density.smoothstep(.03,.59)).mul(z.smoothstep(.07,.34))
  const step=gaze.sub(N.mul(z)).div(z.max(.46)).mul(metres/tile).mul(fade)
  const travel=float(0).toVar()
  If(fade.greaterThan(.03),()=>{
   const height=float(1).toVar(),last=float(.25).toVar()
   Loop(11,()=>{
    const pt=uv.add(step.mul(height.sub(.52))).toVar()
    const sample=coord=>texture(map,coord).level(lod).r
    const actual=sample(pt.zy).mul(w.x).add(sample(pt.xz).mul(w.y)).add(sample(pt.xy).mul(w.z))
    const gap=height.sub(actual).toVar()
    If(gap.lessThanEqual(0),()=>{
     travel.assign(height.add(gap.negate().div(last.sub(gap).max(.0001)).mul(.1)).sub(.52))
     Break()
    })
    last.assign(gap)
    height.subAssign(.1)
   })
  })
  return uv.add(step.mul(travel))
 })()
}
