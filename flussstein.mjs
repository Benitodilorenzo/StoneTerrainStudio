// A periodic bed of river cobbles. Carve contact faces where adjacent stones
// press together, then use the remaining gaps to seat smaller chinking stones.
// All four packed channels derive from the same shapes. No per-stone draw calls.
import {clamp,rng,mix,smooth} from './reliefraum.mjs'
const W=2048,H=1024,area=W*H,idx=(x,y)=>(x&2047)+((y&1023)<<11),scan=(x,y)=>4*((x&1023)+((y&1023)<<10))
export function washedBed(src,source,grain,arm,seed){
 const base=new Uint8Array(area*4),normal=new Uint8Array(area*4)
 const random=rng(seed),r=(a,b)=>a+(b-a)*random()
 const owner=new Uint16Array(area),values=new Float32Array(area).fill(-125),next=new Float32Array(area).fill(-125)
 const elements=[{a:1,b:0,x:0,y:0,u:0,v:0,red:.72,green:.69,blue:.64,thick:0,reach:35}]
 function lay(x,y,rx,ry,angle,infill=false){
  const turn=random()*6.28,scale=r(.81,1.58),mineral=random(),t=r(.81,1.13)
  const id=elements.length,cc=Math.cos(angle),ss=Math.sin(angle)
  const skew=r(-.14,.14),split=r(-.13,.14),pow=r(.09,.63)
  elements.push({a:Math.cos(turn)*scale,b:Math.sin(turn)*scale,x,y,u:r(0,W),v:r(0,W),red:t*(1.02-mineral*.139),green:t*(.988-r(0,.055)),blue:t*(.85+mineral*.182),thick:r(.69,1)*(infill?.56:1),reach:Math.min(rx,ry)})
  const spanX=Math.ceil(Math.abs(rx*cc)+Math.abs(ry*ss)+12),spanY=Math.ceil(Math.abs(rx*ss)+Math.abs(ry*cc)+12)
  for(let j=Math.floor(y)-spanY;j<=y+spanY;j++)for(let i=Math.floor(x)-spanX;i<=x+spanX;i++){
   const k=idx(i,j),o=scan(i,j)
   const warpX=(grain[o]-130)*.082+(grain[o+2]-127)*.017,warpY=(grain[o+1]-127)*.081
   const u=i-x+warpX,v=j-y+warpY,tx=(u*cc+v*ss)/rx,ty=(v*cc-u*ss)/ry
   const x2=tx*tx*(1+skew*ty),y2=ty*ty*(1+split*tx)
   const d=(1-Math.sqrt(mix(x2+y2,Math.sqrt(x2*x2+y2*y2),pow)))*Math.min(rx,ry)
   if(d>values[k]){next[k]=values[k];values[k]=d;owner[k]=id}
   else if(d>next[k])next[k]=d
  }
 }
 const beds=8
 let row=r(0,H)
 for(let j=0;j<beds;j++){
  const h=H/beds,n=Math.round(2*r(.49,.874)*beds),f=Array.from({length:n},()=>r(.48,1.53)),a=W/f.reduce((x,y)=>x+y)
  let x=r(-130,290)
  for(const s of f){
   const w=s*a,y=row+h*r(-.134,.134)
   lay(x+w*.5,y,w*r(.466,.56),h*r(.427,.61),r(-.24,.24))
   x+=w
  }
  row+=h
 }
 // Select the deepest unoccupied valleys in three scales. No thin mortar
 // sliver is treated as an entire stone.
 for(const min of [22,12,6]){
  const spots=[]
  for(let j=0;j<H;j+=5)for(let i=0;i<W;i+=5)if(values[idx(i,j)]<-min)spots.push([i,j,-values[idx(i,j)]+random()*5])
  spots.sort((a,b)=>b[2]-a[2])
  for(const [x,y] of spots){
   const space=-values[idx(x,y)]
   if(space<min||random()<.16)continue
   const rad=Math.min(space,52)
   lay(x,y,rad*r(.95,1.46),rad*r(.67,.97),r(-1.1,1.1),true)
  }
 }
 const height=new Float32Array(area)
 const wrap=n=>clamp(Math.round(n),0,255)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const p=idx(i,j),o=4*p,e=elements[owner[p]]
  const dx=i-Math.round((i-e.x)/W)*W-e.x,dy=j-Math.round((j-e.y)/H)*H-e.y
  const k=scan(Math.floor(e.a*dx-e.b*dy+e.u),Math.floor(e.b*dx+e.a*dy+e.v))
  const edge=Math.min(values[p],(values[p]-next[p])*.52)
  const d=edge-1.42+(source[k]+source[k+1]-255)*.015
  const mixRock=smooth(-1,2.1,d),seat=smooth(-1.5,6.8,d)
  const z=clamp(d/Math.max(3,e.reach)),dome=Math.sqrt(z*(2-z))
  const grit=(grain[scan(i,j)]-127)*.00145,rough=(arm[k+1]-165)*.00048
  const crystal=clamp((src[k]+src[k+1]+src[k+2]-206)*.00265,-.19,.25)
  height[p]=clamp(.068+grit+mixRock*(.16+e.thick*(.48*dome+.26*seat)+crystal*.26+rough))
  const mortar=(src[scan(i,j)+1]*.65+29)*(1-.29*seat)
  const shade=.91+.115*seat+.016*dome,lum=src[k+1]*.43+30
  base[o]=wrap(mix(mortar*1.04,(src[k]*.523+lum)*e.red*shade,mixRock))
  base[o+1]=wrap(mix(mortar,(src[k+1]*.548+lum)*e.green*shade,mixRock))
  base[o+2]=wrap(mix(mortar*.94,(src[k+2]*.578+lum)*e.blue*shade,mixRock))
  base[o+3]=wrap((.483+.231*seat+.13*dome+.167*e.thick*mixRock)*(arm[k]*.38+157))
  normal[o+2]=wrap(height[p]*255);normal[o+3]=wrap(arm[k+1]*.56+74+21*(1-seat))
 }
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=4*idx(x,y)
  const gx=(height[idx(x-2,y)]-height[idx(x+2,y)])*6.92
  const gy=(height[idx(x,y-2)]-height[idx(x,y+2)])*6.92
  const z=126/Math.sqrt(1+gx*gx+gy*gy)
  normal[k]=wrap(127.5+gx*z);normal[k+1]=wrap(127.5+gy*z)
 }
 return [base,normal]
}
