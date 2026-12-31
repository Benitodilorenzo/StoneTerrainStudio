import {extract,noise,smooth,smax,clamp} from './reliefraum.mjs'
// A sea arch following a tilted, formerly continuous limestone fin.
// The surf erodes the softer middle band from both faces. There is no
// alpha cutout or back plane, the opening is water and air on both sides.
export function arch(c,face,p,indices){
 const M=noise(c.seed+128),N=noise(c.seed+109)
 const step=(x,w=.055)=>Math.floor(x)+smooth(.5-w,.5+w,x-Math.floor(x))
 const split=(x,span)=>Math.max(0,1-Math.abs(x-Math.round(x))/span)
 const W=.483*c.width+.837*c.depth,H=c.height*.617,T=.636*c.depth
 const s=.902,co=Math.sqrt(1-s*s)
 // Choose a projecting headland rather than a fixed X. A sheltered bay
 // can otherwise swallow the entire arch. Account for the opposite bank
 // at several sections through the opening, including low tide.
 let X=0,Z=-Infinity,best=-Infinity
 for(let j=-38;j<=36;j++){
  const x=j*c.width*.0185
  const lip=Math.max(...[.015,.057,.12].map(h=>face(x,h*c.height)))
  let clear=lip-T*.061
  for(let k=0;k<8;k++){
   const t=(.23+.055*k)*W
   for(const a of [-.22,0,.22])for(const h of [.014,.107,.196]){
    const z=face(x+t*co+a*T,h*c.height)
    clear=Math.max(clear,z-s*t+.229*T)
   }
  }
  const score=lip-(clear-lip)*2.71-Math.abs(x)*.037
  if(score>best){best=score;X=x;Z=clear}
 }
 const obj=extract([2,1.19,1],[96,60,35],(x,y,z)=>{
  const square=x*.53+1.23*y-.13*z
  const joint=x*3.71-y*.443+.104*M(x*3,2)+z*.319
  const ledge=step(square*6-.5),block=step(joint-.5)
  const rough=.012*N(x*26+z*6,y*13)+.019*M(x*8.6,y*8-z*2.7)
  const bed=.047*split(6*square,.139)+.06*split(joint,.095)
  const apex=.783-.319*x+.069*(1-smooth(.11,.29,Math.abs(x-.171)))+.085*M(x*3.11,z*2.19)+.043*N(x*6,z*4.85)-.065*split(joint,.211)
  const roof=y-apex-.087*smooth(.37,.69,x)+.046*step(5*x)*.351+.03*rough
  const tide=.044*Math.exp(-((y-.081)**2)/.0019)
  const face=Math.abs(z+.025*N(x*4,y*1.52)-.13*x+.053*y)-.213-.052*M(block,5.1)-.047*N(ledge,.71)
       +.039*y+bed+.056*x+.58*tide+rough
  const trend=x-.127-.132*y-.09*z-.04*M(y*7,z*4.1)
  const crown=Math.max(0,y-.203-.098*x+.063*z)
  const cut=(Math.abs(trend/.394)**2.41+(crown/.237)**2.41)**(1/2.41)
  const bore=(1-cut)*.31+.038*M(x*6.92,y*6.14)+.031*N(x*10.4,z*13)+.048*Math.abs(z)+.46*tide
  const end=Math.abs(x-.011)-.947+.133*y+.016*N(11*z,y*5)-.054*M(3*z,y*2.37)
  return smax(Math.max(face,end,roof,.016-y),bore+rough*.5,.014+c.soft*.027)
 },true)
 const start=p.length/3,verts=obj.positions,offset=Math.max(1,H*.068)
 for(let i=0;i<verts.length;i+=3){
  const u=(verts[i]+.717)*W*.5,z=verts[i+2]*T
  p.push(X+co*u-s*z,verts[i+1]*H-offset,Z+s*u+co*z)
 }
 for(const i of obj.indices)indices.push(i+start)
 const dx=.411*W
 return {x:X+co*dx,y:H*.279,z:Z+s*dx,width:W,height:H,angle:[co,s],first:start,count:verts.length/3}
}
