// Height contributions in metres. Only applied to furrows and river sand.
// Field rows start as pulls of a plough, each with its own offset, width and
// drift. The seedlings and surface use the same irregular crest coordinates.
import {smooth,clamp} from './reliefraum.mjs'
export function plough(N,x,z){
 const meander=.061*N(.62*x,.51*z)+.174*N(.19*x+.12,.23*z)+.016*N(2.2*x,2.4*z)
 const a=(x+.226*z+meander)/.528,k=Math.floor(a)
 let u=2,key=k
 for(let j=k;j<=k+1;j++){
  const t=a-j-.169*N(j,4)-.081*N(j,z*.71)-.045*N(j,1.51*z)
  if(Math.abs(t)<Math.abs(u)){key=j;u=t}
 }
 const side=.38+.103*N(key,z*.693)+.036*N(.6*key,2.5*z)
 const d=Math.abs(u)/(u>0?side*1.14:side*.86)
 const crest=1-smooth(.044,1.2,d)
 const full=smooth(-.69,.041,N(key,18+z*.478)+.19*N(key,9+1.062*z))
 const gap=smooth(-.71,-.02,N(x*.47+z*.18,z*.62-2.54))
 const strength=(.44+.56*full)*(.69+.31*gap)*(1+.18*N(key,z*2.7)+.18*N(key,6))
 return {crest,strength}
}
// A compact clod has a broken, slightly tilted cap and one steep flank.
function lumps(N,x,z){
 const X=4.8*x+.19*N(4*x,3.8*z),Z=5.8*z+.19*N(3.12*x,5.1*z)
 const a=Math.floor(X),b=Math.floor(Z)
 let y=0
 for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
  const t=N(i+76,j+37)
  if(t<-.38)continue
  const dx=X-i-.5-.43*N(i+27,j),dz=Z-j-.5-.41*N(i-16,j+3)
  if(Math.abs(dx)>.91||Math.abs(dz)>.87)continue
  const w=.41+.125*t+.085*N(i,j)
  const f=(Math.abs(dx+.33*dz)+.22*Math.abs(dx-dz))*.82
  const d=Math.max(f,Math.abs(.21*dx-dz)*(.71+.23*N(i-1,j+54)))/w
  const cap=clamp(Math.min(1-.39*dx+.15*dz-.19*d,(1-d)*2.21))
  y=Math.max(y,cap*(.5+.54*t))
 }
 return y
}
export function turnedEarth(N,x,z,clump,crumble,step){
 const {crest,strength}=plough(N,x,z)
 const lump=lumps(N,x,z)
 const local=smooth(-.47,.57,N(.92*x+11.7,z*1.287)+.56*clump)
 const scale=1-smooth(.08,.38,step)
 const broken=lump*(.028+.069*local)*(1-smooth(.045,.157,step))
 const crestY=crest*(.128*strength+.017*crumble)
 const base=.021*clump+.014*crumble+Math.max(0,crumble)*.028*local
 return {y:scale*(crestY+base)+.037*(1-scale),broken}
}
// A shallow stream leaves ripple trains only where the local shear is right.
// Two differently directed, tapered fans. A slower patch interrupts both.
export function windrow(N,x,z,drift,clump,step){
 const flow=N(x*.42-2,z*.56),bank=N(.54*x+.23*z,1.09*z+3.26)
 const rip=(u,v)=>{
  const t=u-Math.floor(u)
  const side=.62+.116*v
  return (t<side?smooth(0,side,t):1-smooth(side,1,t))-.5
 }
 const a=z+.18*x+.167*N(.58*x,.49*z)+.104*flow+.05*N(.88*x,1.42*z)
 const b=z-.16*x+.18*bank+.157*N(.93*x,.26*z)
 const ripple=rip(3.7*a+.227*N(x*.84,a*3.4),flow)
 const cross=rip(2.92*b+.293*N(x*.73,b*2.7),bank)
 const exposed=smooth(-.41,.4,flow-.52*drift+.27*clump)
 const next=smooth(-.29,.49,bank-.43*N(.36*x,.39*z))
 const bed=.017*clump+.032*N(x*.83+.49*z,.99*z)+.024*flow
 const y=.046*exposed*ripple+.034*(1-.76*exposed)*next*cross
 return bed+y*(1-smooth(.067,.183,step))
}
