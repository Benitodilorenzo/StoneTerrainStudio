import {Vector3,Triangle} from 'three/webgpu'

// Exact Euclidean clearance to the reference surface, independent of the
// active LOD, view direction and panning of the orbital pivot.
export const eyeHeight=1.65
const fmt=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
export function meter(mesh,eye){
 const {positions:p,indices:i,cfg}=mesh
 const p0=new Vector3(Infinity,0,0),t=new Triangle(),nearest=new Vector3()
 // Each short run follows a chart row. Test its tight bounding box before
 // considering triangles. No second hierarchy or external dependency.
 const step=32*3
 const bounds=new Float32Array(Math.ceil(i.length/step)*6)
 for(let j=0,k=0;j<i.length;j+=step,k+=6){
  const end=Math.min(i.length,j+step)
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
  for(let n=j;n<end;n++){
   const off=i[n]*3,a=p[off],b=p[off+1],c=p[off+2]
   x=Math.min(x,a);y=Math.min(y,b);z=Math.min(z,c)
   X=Math.max(X,a);Y=Math.max(Y,b);Z=Math.max(Z,c)
  }
  bounds.set([x,y,z,X,Y,Z],k)
 }
 let memo,first=0
 function distance(v){
  if(v.equals(p0))return memo
  let best=Infinity
  for(let start=first,k=0;k<bounds.length;k+=6){
   const b=(start+k)%bounds.length
   const x=Math.max(0,bounds[b]-v.x,v.x-bounds[b+3])
   const y=Math.max(0,bounds[b+1]-v.y,v.y-bounds[b+4])
   const z=Math.max(0,bounds[b+2]-v.z,v.z-bounds[b+5])
   if(x*x+y*y+z*z>=best)continue
   const end=Math.min(i.length,step*(b/6+1))
   for(let j=step*b/6;j<end;j+=3){
    t.a.fromArray(p,3*i[j]);t.b.fromArray(p,3*i[j+1]);t.c.fromArray(p,3*i[j+2])
    t.closestPointToPoint(v,nearest)
    const sq=nearest.distanceToSquared(v)
    if(sq<best){best=sq;first=b}
   }
  }
  p0.copy(v);return memo=Math.sqrt(best)
 }
 const ruler=document.getElementById('ruler'),hud=document.getElementById('meters')
 function show(center){
  const clearance=distance(eye.position),height=eye.position.y
  hud.textContent=fmt(clearance)+' m to rock · '+fmt(height)+' m camera height'
  hud.title='To rock center '+fmt(center)+' m'
  ruler.style.display='none'
  if(document.getElementById('measureButton').getAttribute('aria-pressed')==='true'){
   const width=ruler.parentNode.clientWidth,h=ruler.parentNode.clientHeight
   // Project every mark separately so perspective and elevation are preserved.
   const right=new Vector3().setFromMatrixColumn(eye.matrixWorld,0)
   right.y=0;right.normalize()
   let min=0
   for(let j=0;j<p.length;j+=3)min=Math.min(min,p[j]*right.x+p[j+2]*right.z)
   const baseline=right.multiplyScalar(min-.17)
   const xy=m=>baseline.clone().setY(m).project(eye).multiply(new Vector3(width/2,-h/2,1)).add(new Vector3(width/2,h/2,0))
   const a=xy(0),side=xy(eyeHeight)
   const topLimit=Math.max(110,ruler.parentNode.querySelector('header').getBoundingClientRect().bottom+14)
   const cropped=xy(2).y<topLimit
   const b=xy(cropped?eyeHeight:2)
   if(a.z<1&&b.z<1&&a.y-b.y>26&&side.x>20&&side.x<width&&a.y>0&&b.y<h&&b.y>=topLimit){
    const high=a.y-b.y>185
    const marks=[]
    const line=(u,v,color,weight=1)=>'<line x1="'+u.x.toFixed(2)+'" y1="'+u.y.toFixed(2)+'" x2="'+v.x.toFixed(2)+'" y2="'+v.y.toFixed(2)+'" stroke="'+color+'" stroke-width="'+weight+'"/>'
    marks.push(line(a,b,'#f3edda',1.4))
    const offset=(v,n)=>({x:v.x+n,y:v.y})
    function mark(v,tick,text,c){
     marks.push(line(offset(v,-tick),offset(v,2),c,1.3))
     if(text)marks.push('<text x="'+(v.x-tick-6)+'" y="'+(v.y+4)+'" text-anchor="end" fill="'+c+'">'+text+'</text>')
    }
    for(let i=0;i<=(cropped?16:20);i++){
     if(!high&&i%10)continue
     if(!high&&i===20&&a.y-b.y<105)continue
     const caption=high&&i%5===0&&i!==15||i===0||i===20
     mark(xy(i/10),i%5===0?10:4,caption&&(high||i===0||a.y-b.y>105)?(i/10).toString()+' m':'','#f1eada')
    }
    const label=side.x>162&&high?'Eye level 1.65 m':'1.65 m'
    if(side.x>56)mark(side,13,label,'#ffcf70')
    marks.push(line(side,offset(side,16),'#ffcf70',2))
    ruler.innerHTML=marks.join('')
    ruler.style.display='block'
   }
  }
  return {clearance,center,eyeHeight:height}
 }
 return {distance,show}
}
