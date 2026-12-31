import {fractures} from './bruchfeld.mjs'
import {noise,rng,clamp,smooth,mix as lerp} from './reliefraum.mjs'

// Shore coordinates: X follows the headland, Z grows out to sea, Y is up.
// Long folds, tilted cleavage, block faces and fallen rock have separate
// scales. Granite and gneiss fracture along conjugate steep joints, while
// slate peels in beds and chalk has an almost uninterrupted grass lip.
export function geology(c){
 const {width:w,depth:d,height:H,rock,seed,slope,wear}=c
 const N=noise(seed),M=noise(seed+781)
 const folded=c.formation==='fold',fire=c.formation==='caldera'
 const chalk=rock==='chalk',hex=rock==='basalt',slate=rock==='slate'
 const tor=['gohrisch','sandstone'].includes(rock),karst=['dolomite','limestone','tuff'].includes(rock)
 const hard=clamp(1.09-.76*c.soft,.24,1),bias=rng(seed+467)()*3
 // A linear interpolant makes planar escarpments. Rounding only acts
 // within the outer few centimetres of a fracture.
 function saw(x,k){
  const i=Math.floor(x)
  return lerp(M(i,k),M(i+1,k),x-i)
 }
 const seam=(k,w)=>Math.max(0,1-Math.abs(k-Math.round(k))/w)
 const bench=(t,s=.06)=>{const a=Math.floor(t);return a+smooth(.5-s,.5+s,t-a)}
 const split=(u,v)=>u*(tor?2.49:karst?1.99:2.79)+v*(karst?-.185:tor?.036:.258)+.27*M(u*1.41,3.8)+.013*N(u*11,v*5)+bias
 function span(x){
  const u=x/w
  const head=u+N(u*.71,3)*.116
  const prom=.65*Math.cos(head*3.23-.84)+.52*M(u*1.23,1.94)+.21*saw(u*3.2-.22,7)
  const flank=.53*saw(1.36*u+.266,15)+.43*Math.sin(u*1.8-1.11)+.16*saw(5.18*u,17)
  return d*(chalk?.92*flank:hex?flank*.87:slate?prom*.9-.21*flank:karst?.29*prom+.91*flank:tor?.73*prom+.26*flank:prom+.34*flank)
 }
 // Breaches are sparse events along a headland. Their upper width and
 // throw differ from the surf zone. Some reappear only below the lip.
 const rnd=rng(seed+2041),joints=fractures(c,N,M,rng(seed+8761))
 const slices=Array.from({length:27},()=>[])
 for(let u=-5.18;u<5.4;){
  const narrow=.036+rnd()**2*.139
  const dx=(rnd()-.55)*(chalk?.13:folded?.89:.39)
  const upper=rnd()>.25,top=upper?1.3:.21+.64*rnd(),foot=rnd()>.46?-.3:.08+.61*rnd()
  const g={u,w:narrow,dx,top,foot:Math.min(foot,top-.31),z:.11+.33*rnd(),h:.08+.307*rnd(),skew:rnd()-.5}
  for(let i=0;i<slices.length;i++)if(Math.abs((i+.5)/2-6-u)<(.35+2*narrow+1.39*Math.abs(dx)))slices[i].push(g)
  u+=narrow*2+.154+.58*rnd()**1.5
 }
 function cleft(u,v,topOnly=false){
  let depth=0
  for(const g of slices[Math.floor((u+6)*2)]||[]){
   if(topOnly&&g.top<1)continue
   const x=u-g.u+(v-.75)*g.dx+.0134*M(u*4.8,2.1*v)
   const width=g.w*(.53+.63*clamp(v)+g.skew*x*3)
   const s=clamp(1-Math.abs(x)/Math.max(.019,width))
   const t=topOnly?1:smooth(g.foot,g.foot+.28,v)*(1-smooth(g.top-.22,g.top,v))
   depth=Math.max(depth,t*s*(topOnly?g.h:g.z))
  }
  return depth
 }
 function ridge(x){
  const u=x/w,fracture=split(u,.76)
  const cut=cleft(u,.76,true)
  const rolls=.093*saw(u*3.47,6.1)+.029*saw(u*9.3,1)+.011*saw(u*43.1,8)
  const main=.765+.227*N(u*.79,7)+.193*saw(u*1.36,5)
  if(folded){
   const lip=.778+.19*saw(1.283*u,4.1)+.143*N(u*.96,6)+.047*saw(5.71*u,13)
   return H*clamp(lip-.59*cut+.034*saw(u*13,1)-.047*Math.max(0,1.3*N(u*7.9,17)),.26,1.15)
  }
  if(fire){
   const lip=.66+.197*Math.sin(2.811*u)+.127*saw(u*1.034,5)+.113*M(u*.71,3.8)
   return H*clamp(.65*lip+.35*bench(lip*7,.184)/7+.022*saw(u*19,6)-.51*cut,.29,1.06)
  }
  if(chalk)return H*(.698+.161*Math.cos(2.74*u+.37)+.112*M(1.21*u-.7,6)+.012*saw(u*13,1)-.18*cut)
  if(hex)return H*clamp(main*.93+rolls*.84+.035*saw(u*26,7)-.38*cut,.35,1.12)
  if(slate)return H*clamp(.801+.14*M(u*1.43,3)+.072*saw(u*2.83,6)+.44*rolls-.37*cut,.25,1.18)
  if(tor)return H*clamp(main+rolls*.57+.114*M(bench(fracture-.5),4)-.441*seam(fracture,.183)-.127*seam(u*5.7+bias,.157),.27,1.13)
  if(karst)return H*clamp(main+.66*rolls+.096*saw(u*3.7+.3,12)-cut+.039*N(u*8,2),.225,1.185)
  const crest=main+.91*rolls-(rock==='gneiss'?.18*seam(fracture-.09,.21):.64*cut)
  return H*clamp(crest*.61+.39*bench(crest*11,.049)/11,.276,1.19)
 }
 function face(x,y){
  const u=x/w,v=y/H,head=span(x)
  const fine=.017*saw(u*24.2+v*1.16,4.52)+.014*N(u*41.7,v*14)+.008*M(u*17,v*27)
  const tide=(.053+.043*N(u*4.8,7))*Math.exp(-((y-1.05)**2)/Math.min(11,H*.119))
  const lean=(.107-.91*slope)*v
  const A=u*23,B=v*13.6,scarp=cleft(u,v)
  const plane=joints.planes(u*4.21+.53*v,1.61*v+u*.36)
  const alt=M(1.92*u,3.88)
  const regional=.087*plane+.042*saw(5.76*u-.57*v,9)+.052*alt
  if(chalk||hex){
   // Dissolving chalk has shallow runnels beneath a broken overhang.
   // Basalt entablature fractures out of register with the lower columns.
   const lip=v+.067*plane-.59-.04*M(u*3.17,v*.45)
   const line=.041*smooth(-.04,.024,lip)*(.22+.68*alt)
   const small=joints.outcrop(A,B)*(chalk?.049:.107)
   const crumbling=(chalk?.055:.13)*Math.max(0,M(u*3.7+v*.63,4.5))*(1-smooth(.2,.52,v))
   return head+d*((chalk?.29:.44)*lean+regional+small-scarp*(chalk?.54:.49)+line+crumbling+fine*(chalk?.47:.54)-(chalk?.5:1)*tide)
  }
  if(fire||folded||slate){
   const dip=v+(fire?-.039:.086)*u+.059*M(u*.829,4)+.011*N(u*4.6,v*6.2)
   const offset=.192*smooth(-.017,.026,plane-.18)*N(1.84*u,v*.14)
   const low=(1-smooth(.06,.308,v))*(.212+.109*M(u*2.03,5))
   const outcrop=joints.outcrop(A,B+offset)
   const lip=dip-(.38+.1*alt)
   const ledge=(1-smooth(-.049,.011,lip))*(fire?.155:.103)*(.43+.61*M(u*2.74,2.9))
   const shoulder=folded?.106*saw(3.21*u+2.42*v+.52*N(u,3),11):0
   return head+d*(regional+lean*(fire?.53:folded?.74:.43)+(folded?.187:fire?.171:.178)*outcrop
          +low+ledge+shoulder+fine*(fire?1.12:.87)-.76*scarp-tide)
  }
  if(!tor&&rock!=='gneiss'){
   const apron=(1-smooth(.02,.426,v))*(.19+.129*M(u*2.34,2))
   const stalk=karst?.092*saw(6.6*u-.56*v+alt*.26,5.17):.098*saw(u*3.79+.41*v,4.31)
   const groove=.072*joints.planes(u*5.78+v*1.22,v*2.19+alt)
   const block=joints.outcrop(A,B)*(karst?.192:.159)
   return head+d*(lean*(karst?.818:.659)+regional+groove+stalk+block+apron-(karst?1.09:.78)*scarp+fine*hard-tide)
  }
  const jointsAt=split(u,v),family=jointsAt*2.29+.253*saw(u*4.6+v*.49,16)
  const crack=seam(jointsAt,.137)+.46*seam(family+.178,.135)
  // Two sets of long joints bound each crag. Step offsets and the
  // disappearance of weak beds are tied to the fracture block. Long
  // unbroken faces can then stand beside deeply eroded buttresses.
  const part=u*3.79+.107*saw(u*3.15,10.3)+(.117+.16*M(u,5))*v+.014*N(u*7,v*3.9)
  const J=bench(part-.5,.065+.046*c.soft)
  const axis=(tor?.079:karst?.139:.166)*u+v+.017*M(u*1.72,2)
  const rise=.784*N(J,3.8)
  const bands=axis*(3.46+.63*M(J,6.1))+rise+.047*M(u*4.2,v*4.4)
  const ledgeBand=bench(bands-.5,.074+.093*c.soft)
  const strength=smooth(-.805,.458,M(u*2.39+v*.45,3.1)+N(J*.81,ledgeBand*.76))
  const change=.144*M(J*.874,ledgeBand)
  const p2=u*8.01-v*.519+.21*N(u*2.64,v*.85)+bias
  const C=bench(p2-.5,.083)
  const first=.22*N(J,7)+.095*M(C,4.27)+.113*(part-J-.5)*M(J,2)
  const field=saw(u*7.28+v*.311,6.12)*.053+.066*saw(u*2.28+v*.097,4.1)
  const plate=.047*(ledgeBand-bands+.5)+change-.082*seam(bands,.171)
  const shear=seam(part,.153)*(.089+.062*N(J,4))+seam(p2,.157)*.071
  const block=(tor?.44:karst?.384:.297)*crack*(.84+.39*M(jointsAt,v*2.1))
  const faults=(karst?.177:.132)*seam(1.71*u-.72*v+.16*N(u*1.88,3.71),.131)
  const apron=smooth(.41,.026,v)*(.23+.119*M(u*3.1,7))
  const walk=M(u*1.69,5)*.064
  const ledge=1-smooth(.394+walk,.431+walk,v)
  const terrace=(1-smooth(.68,.704,v+walk))*(.066+.061*N(u*3.08,4))
  const erode=wear*(.073*M(u*6,v*4)+.053*N(u*21.6,v*7.2))
  const aspect=tor?.159:karst?.816:.689
  return head+d*(lean*aspect+first+field+plate*strength+.15*(ledge-.5)+terrace-.036-shear-block-faults+fine*hard+apron+erode-tide)
 }
 return {face,ridge,span}
}
