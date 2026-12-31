import * as T from 'three/webgpu'
import {climate,shoreMaterial} from './felslicht.mjs'
import {breakersSurface} from './wasserlinie.mjs'
import {attr,geometry} from './naturlicht.mjs'
import {noise,rng,clamp,smooth,mix as lerp} from './reliefraum.mjs'
import {arch} from './brandungstor.mjs'
import {geology} from './kluft.mjs'
import {sections,attachLOD} from './abschnitte.mjs'

// A continuous coastline in metres, carved by several families of joints.
// The ridge is shared with the plateau. No repeated camera-facing backdrop.
export function profile(c){
 const N=noise(c.seed),M=noise(c.seed+781),r=rng(c.seed+3504)
 const width=c.width,height=c.height,depth=c.depth
 const white=c.rock==='chalk',columns=c.rock==='basalt',beds=c.rock==='slate',turrets=['sandstone','gohrisch'].includes(c.rock),karst=['dolomite','limestone'].includes(c.rock)
 const {span,face,ridge}=geology(c)
 const NX=630,NY=72,top=10,p=[],ind=[]
 for(let i=0;i<=NX;i++){
  const x=width*10*(i/NX-.5),h=ridge(x),z=face(x,h)
  for(let j=0;j<=NY+top;j++){
   const k=p.length/3,step=NY+1+top
   if(j<=NY){
    const t=j/NY,y=lerp(-4,h,t)
    const s=x+(.2-r()*.4)*width/NX*4*Math.sin(t*Math.PI)
    p.push(s,y,j===NY?z:face(s,y))
   }else{
    const t=(j-NY)/top
    const fall=smooth(.74,1,t)
    p.push(x,lerp(h+height*(.135*t+.062*M(x/width*4,t*3)*Math.min(t*6,1)),-4,fall),z-t*depth*1.68-fall*depth*.74)
   }
   if(i&&j)ind.push(k-step-1,k-1,k-step,k-1,k,k-step)
  }
 }
 // The foot of a detached stack reaches below the ocean even at low tide.
 const shoals=[],caps=new Set()
 const lid=(a,b,c)=>{caps.add(ind.length);ind.push(a,b,c)}
 // An oblique fracture prism cut along its corners. Each stack has a fault
 // ledge, a wave-worn foot and a broken cap. Keep the outlines angular.
 function stack(x,z,R,H,edge){
  const n=8,a=(beds?-.16:karst?.49:.22)+(r()-.5)*(edge?.71:2.9)
  const U=Math.cos(a),V=Math.sin(a),Z=R*(edge?.83:1)*(.46+r()*.52)
  const slope=(r()-.5)*(edge?.76:1.04),tip=(r()-.5)*(beds?.49:.74)
  const first=p.length/3,level=.34+.41*r(),lean=(r()-.56)*R*.77
  const offset=(r()-.5)*R*.47
  const cut=()=>.057+r()*.704
  const outline=[[-1,-1+cut()],[-1+cut(),-1],[1-cut(),-1],[1,-1+cut()],[1,1-cut()],[1-cut(),1],[-1+cut(),1],[-1,1-cut()]]
  const low=Math.min(3,Math.max(1,H*.33))
  const variation=N(x*.29,z*.23),spire=H>2.65*R,apex=.314+.259*variation+(spire?.09:.048)
  const rim=lerp(.61,.917,Math.abs(variation))
  const notches=H<3?[[0,1.08],[.64,.88],[1,apex+.14]]:[[0,1.14],[.113,.97],[level-.042,.948],[level,.748],[Math.max(rim,level+.105),.676],[1,apex]]
  const length=Math.min(R*1.63,H)
  // Give the large offshore remnants an eroded foot, tilted benches and
  // a split crown. Preserve the seed sequence for the adjacent rock fans.
  if(!edge&&H>height*.20&&R>depth*.094&&H>3.1){
   for(let j=0;j<notches.length*2*n;j++)r()
   const s=rng(c.seed+Math.floor(x*103+z*79+H*13)),segments=16
   const frame=[]
   for(let k=0;k<8;k++){
    const A=outline[k],B=outline[(k+1)%8],r=.34+s()*.32
    frame.push(A,[lerp(A[0],B[0],r),lerp(A[1],B[1],r)])
   }
   const drift=variation*.195,side=s()<.5?1:-1
   const joint=s()*.1+.28,scar=.56+s()*.11
   const cutAt=Math.floor(segments*s())
   const layers=[[0,1.116],[.088,.974],[.128,1.07],[joint-.074,1.015],[joint,.859],[scar-.048,.87],[scar,.761],[.773,.794],[.826,.711],[.95,.685],[1,.54]]
   const dim=frame.map(([u,v],i)=>{
    const f=s()*.123,weak=Math.min(Math.abs(i-cutAt),segments-Math.abs(i-cutAt))
    const fall=clamp(side*(u+.29*v)-.1,0,1)
    return {f,weak,fall,skin:.985+.112*N(x*.9,i*.6)-(weak===0?.261:weak===1?.069:0),
     crown:1-(white?.086:beds?.117:.177)*fall-(weak===0?.139:0)+M(x*.56,1.9*i)*.045}
   })
   for(let j=0;j<layers.length;j++){
    const [t,size]=layers[j]
    for(let i=0;i<segments;i++){
     const [u,v]=frame[i],{skin,fall,crown,weak,f}=dim[i]
     const h=H*(1+(crown-1)*smooth(.19,1,t))+Math.min(R,H*.42)*(.197*tip*u+.22*slope*v)
     const sheared=(j>=4?1:0)*.099*side+(j>=6?drift*.7:0)
     const q=skin*(size+M(x*.23+i*.62,t*8.95)*.061+.12*f-(j===5&&weak<3?.109:0))
     const X=R*(q*u+sheared-.186*side*fall*smooth(.71,.96,t)),Y=lerp(-low,h,t),Zed=Z*(q*v+.087*variation*t)
     const k=p.length/3,dx=x+lean*t*.71,dz=z+offset*t*.74
     p.push(dx+U*X-V*Zed,Y,dz+V*X+U*Zed)
     const b=i===segments-1?k-segments+1:k+1
     if(j)ind.push(k-segments,k,b,b,b-segments,k-segments)
    }
   }
   const cap=first+(layers.length-1)*segments,k=p.length/3
   p.push(x+lean*.71+R*U*.099*side,H*.992,z+offset*.74+R*V*.099*side)
   for(let i=0;i<segments;i++)lid(k,cap+(i+1)%segments,cap+i)
   if(!edge)shoals.push([x,z,R])
   return
  }
  const ridges=outline.map(([u,v],i)=>u*tip*.69+v*slope*.647+.224*N(x*1.78,i)+.21*variation*v)
  for(let j=0;j<notches.length;j++){
   const [t,size]=notches[j]
   for(let i=0;i<n;i++){
    const [u,v]=outline[i],grain=M(i*.76+.87,x*.43+j*.154)
    const shape=1+.184*grain-.238*(i===Math.floor(Math.abs(variation)*8)?1:0)
    const L=u*R*(size+r()*.086)*shape,D=v*Z*(size+r()*.067)*shape
    const y=lerp(-low,H+length*ridges[i]*(H>3?.46:.76),t)
    const k=p.length/3,fall=Math.max(0,t-.595)
    p.push(x+U*L-V*D+lean*t+R*fall*variation,y,z+U*D+V*L+offset*t-Z*fall*.27)
    const b=i===n-1?k-n+1:k+1
    if(j)ind.push(k-n,k,b,b,b-n,k-n)
   }
  }
  const cap=first+(notches.length-1)*n,k=p.length/3
  p.push(x+lean+.405*R*variation,H+length*(.094+.11*variation),z+offset-.109*Z)
  for(let i=0;i<n;i++)lid(k,cap+(i+1)%n,cap+i)
  if(!edge&&H>.47)shoals.push([x,z,R])
 }
 // Columnar basalt has lower and upper benches with a common local axis.
 // Each column shares its end cap and side vertices. No extra material pass.
 if(columns){
  const step=width/37
  // Shared cooling fans grow and fracture in groups. The upper ends
  // are oblique breaks and never share a single machined horizontal cap.
  for(let i=-181;i<182;i++){
   const x=(i+.64*M(i*.064,41)+.137*M(i*.63,9))*step,cap=ridge(x)
   const R=(.76+.15*N(i*.081,17)+.18*M(i*.27,9)+r()*.12)*step,start=p.length/3
   const missing=N(x/width*3.4,6.1)
   if(missing<-.37||M(i*.11,3.8)<-.804)continue
   const high=cap*clamp(.52+.3*N(x/width*2.93,3)+.19*M(x/width*7,8)+.157*r()+.16*missing,.068,.984)
   const incline=.64*N(x/width*1.4,8)+.22*M(x/width*2.7,1.52)+.082*M(i*.31,2.1)
   const axis=Math.min(.38*high,step*6)*incline
   const foot=face(x-axis*.5,.014*high)+R*1.45
   const level=Math.min(foot,face(x,.31*high)+(.071+.061*missing+.071*N(x/width*6.2,21)+r()*.027)*depth)
   const faces=6,phase=r()*.41,shift=axis
   const breakSide=M(i*.12,5)*2.1,tilt=.16+.64*Math.abs(N(.427*i,21)),cut=.075+.126*Math.abs(N(.228*i,3))
   for(let j=0;j<3;j++){
    const t=[0,1-cut,1][j],radius=R*(j===2?.89+.137*M(i*.74,1):1)
    for(let n=0;n<faces;n++){
     const a=phase+n*Math.PI/3
     p.push(x+Math.cos(a)*radius+(t-.5)*shift,lerp(-4,high,t)+(j===2?Math.sin(a+breakSide)*Math.min(R*tilt,(high+4)*cut*.73):0),
      level+Math.sin(a)*radius-(t-.45)*high*.055)
    }
   }
   for(let j=0;j<2;j++)for(let n=0;n<faces;n++){
    const a=start+6*j+n,b=start+6*j+(n+1)%6
    ind.push(a,a+6,b,b,a+6,b+6)
   }
   for(let j=1;j<5;j++)lid(start+12,start+13+j,start+12+j)
   shoals.push([x-shift*.44,level+high*.025,R])
  }
 }
 // Talus accumulates in fans at the base of clefts, leaving exposed
 // reaches of coast between fans. Some blocks sit over the waterline.
 const groups=white?17:columns?37:beds?26:44
 for(let j=0;j<groups;j++){
  const x=(j+r()*.75+.11)*width*9.79/groups-width*4.9
  const spread=depth*(.09+.224*r()),fan=white?.24:columns?.58:1
  const largest=spread*(.38+.59*r())*fan
  if(!white&&!columns&&r()<.54){
   const H=ridge(x)*(.21+.48*r()),R=spread*.83
   stack(x,Math.min(face(x,H*.2),face(x,H*.69))-.16*R,R,H,true)
  }
  const n=3+Math.floor(9*r())
  for(let i=0;i<n;i++){
   const k=i/(n-1),a=r()*Math.PI,X=x+(r()-.5)*spread*(1.17+2*k),R=largest*(1-k*.84)*(.55+.59*r())
   const z=face(X,.47)+Math.sin(a)*spread*(.51+1.23*k)-.19*R
   const high=Math.max(.31,R*(.59+r()*(beds?.69:1.04)))*(1-.23*k)
   stack(X,z,R,high,false)
  }
 }
 const stacks=c.formation==='fold'?[[1.7,.67,.193,.44],[-1.88,.97,.18,.27]]:c.formation==='caldera'?[[2.2,.72,.24,.28],[-1.45,.96,.29,.12]]:white?[[-2.56,.68,.119,.46]]:columns?[]:beds?[[1.27,.91,.32,.161]]:
   karst?[[1.26,.91,.37,.45],[1.87,1.3,.24,.28],[-1.85,.94,.23,.46]]:
   turrets?[[.97,.91,.197,.62],[1.32,1.27,.181,.35],[1.57,1.09,.139,.31],[-1.79,1.34,.173,.506]]:
   [[1.14,1.01,.26,.38],[1.83,1.37,.174,.194],[-1.56,1.22,.25,.264]]
 for(const [u,z,radius,altitude] of stacks){
  const x=width*(u+.197*(r()-.5)),R=depth*radius,H=height*altitude
  const Z=Math.max(face(x,.6)+R*1.79,span(x)+z*depth)
  stack(x,Z,R,H,false)
  if(!white){
   stack(x+R*.57,Z-R*.1,R*.611,H*.846,false)
   stack(x-R*.71,Z+R*.14,R*.532,H*.667,false)
  }
  for(let k=0;k<8;k++){
   const a=k*2.39,b=.56+r()*.74
   stack(x+Math.cos(a)*R*b,Z+Math.sin(a)*R*b*.77,R*(.24+.4*r()),H*(1.66-b)*(.13+.57*r()),false)
  }
 }
 const archway=c.formation==='arch'?arch(c,face,p,ind):null
 return {positions:new Float32Array(p),indices:new Uint32Array(ind),shoals,face,ridge,caps,archway}
}

function ocean(c,o){
 const w=c.width,D=c.depth,s=new T.PlaneGeometry(1,1,144,62)
 s.rotateX(-Math.PI/2)
 const p=s.attributes.position,N=noise(c.seed+711)
 for(let i=0;i<p.count;i++){
  const u=2*p.getX(i),v=2*p.getZ(i)
  const x=w*(u*2.96+2.3*u**5)+430*u**21
  const z=v*D*1.32+D*.25+150*v**5+450*v**13
  const noise=N(x*.127,z*.208)
  const y=.38+.133*N(x*.044,z*.102)+.063*noise+.051*Math.sin(z*.491+.174*x+.87*noise)
  p.setXYZ(i,x,y,z)
 }
 s.computeVertexNormals()
 return s
}
export async function coast(c,info,add){
 const o=profile(c),mesh=add(new T.Mesh(climate(c,geometry(o)),await shoreMaterial(c)),'Sea cliff',true)
 const surface=!c.site&&ocean(c,o),water=surface&&add(new T.Mesh(surface,await breakersSurface(c,o)),'Surf')
 if(water)water.castShadow=false
 const w=c.width,H=c.height,D=c.depth
 const lod=await sections(mesh,{size:Math.max(14,w*.58),limits:[25,66,147,364],ratios:[1,.573,.271,.106],error:.016,axis:'xy',proxy:4600,caps:o.caps})
 const swell=water?await sections(water,{size:w*4.5,limits:[17,44,104,300],axis:'xz',proxy:510}):null
 const vegetation=c.life&&c.rock!=='chalk'?add(rim(c,o),'Windswept trees'):null
 const hang=c.life&&['limestone','dolomite','gohrisch','tuff'].includes(c.rock)?add(vines(c,o),'Rock vegetation'):null
 if(hang)hang.castShadow=false
 if(vegetation)vegetation.castShadow=false
 attachLOD(info,[lod,swell],[[hang,158],[vegetation,335]])
 info.target=[w*.60,H*.465,o.face(w*.26,.33*H)+D*.43]
 info.eye=[-1.85,.57,1.19];info.scale=Math.max(H*1.15,D*2.7)
 if(o.archway){
  const u=o.archway
  info.target=[u.x,u.y+.041*u.height,u.z];info.eye=[-.94,.18,.442];info.scale=Math.max(u.width*.97,u.height*1.28)
 }
 info.subtitle=(10*w).toFixed(0)+' m of coastline · Peak height '+Math.round(Math.max(...Array.from({length:631},(_,i)=>o.ridge(w*10*(i/630-.5)))))+' m'
 info.bay=o
}

// Silhouette atlas for the distant ridge. Alpha-tested cards cost four
// triangles per tree and keep complete branches at every subdivision.
function rim(c,o){
 const r=rng(c.seed+604),sheet=document.createElement('canvas'),p=[],tint=[],idx=[],uv=[],N=noise(c.seed+53)
 const tropical=['limestone','dolomite','tuff'].includes(c.rock)
 // Only the distant rim uses cards. Each crown keeps gaps between boughs.
 // Tall coastal pines, compact firs, windswept and broad-leaved crowns.
 const W=256,H=384
 sheet.width=1536;sheet.height=H
 const ctx=sheet.getContext('2d')
 for(let i=0;i<6;i++){
  const broad=i>3,old=i===2||i===3,origin=128+W*i,lean=(r()-.53)*(broad?49:old?78:39)
  ctx.save();ctx.beginPath();ctx.rect(i*W,0,W,H);ctx.clip()
  const x=y=>origin+lean*(1-y/H)+3*Math.sin(.024*y+i)+8*Math.cos(y*.014)*y/H
  const bough=(X,Y,U,V,t,w)=>{ctx.beginPath();ctx.strokeStyle=t;ctx.lineWidth=w;ctx.lineCap='round';ctx.moveTo(X,Y);ctx.lineTo(U,V);ctx.stroke()}
  const maxY=broad?232:old?192:289
  for(let y=21;y<H-4;y+=5)bough(x(y),y,x(y+6),y+6,'#67533d',1.33+y*(old?.016:.011))
  const sprig=(X,Y,z,hue)=>{
   for(let j=0;j<13;j++){
    const a=6.28*r(),p=z*Math.sqrt(r()),bx=X+Math.sin(a)*p,by=Y+Math.cos(a)*p*.671
    const light=(.648+.672*r())*hue*(.76+(Y-by)/114+(bx-X)*.006)
    ctx.fillStyle='rgb('+Math.floor((broad?106:75)*light)+','+Math.floor((broad?131:96)*light)+','+Math.floor((broad?56:64)*light)+')'
    ctx.beginPath();ctx.ellipse(bx,by,z*(.057+.33*r()),z*(.078+.241*r()),-1+r()*2,0,6.284);ctx.fill()
   }
  }
  for(let j=0;j<(old?46:broad?76:109);j++){
   const h=14+r()**.88*maxY,side=j%2?1:-1
   const len=broad?41+77*r():old?21+93*r():6+84*(h/317)**.67*(.61+.56*r())
   const endX=x(h)+len*side,endY=h+(broad||old?-1:1)*(.18+r()*.32)*len
   if((old||broad)&&endY<13)continue
   bough(x(h),h,endX,endY,'#4e462e',.86+r()*2)
   const light=(.483+.61*r())*(1.467-h/H)
   for(let b=0;b<len;b+=3.8){
    const t=b/len,sx=x(h)+b*side,sy=h+(endY-h)*t
    if(t<.69&&(broad||old))continue
    if(!broad)bough(sx,sy,sx+(6+r()*11)*side,sy-13*r(),'#395236',1.4)
    sprig(sx,sy,broad?8+r()*23:old?5+r()*14:4+r()*7*(1-t),light)
   }
  }
  for(let t=0;t<27;t++)sprig(x(17)+10*r()-6,22+r()*25,broad?21:8,1.3)
  ctx.restore()
 }
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshBasicMaterial({map,alphaTest:.26,side:T.DoubleSide,vertexColors:true,alphaToCoverage:true})
 mat.userData.own=[map]
 for(let i=0;i<Math.min(2030,33.2*c.width)*c.life;i++){
  const k=Math.floor(r()*630),t=1+Math.floor(r()**1.5*6),j=3*(k*83+72+t)
  const [x,y,z]=o.positions.slice(j,j+3)
  const field=N(x*.065,z*.097)
  if(field<(tropical?-.58:-.326)||y<4)continue
  const n=tropical?(r()<.86?4:2)+Math.floor(2*r()):Math.floor(r()*(r()<.63?4:6))
  const height=Math.min(11.8,c.height*.164)*(.378+.65*r()**1.31+field*.25)*(n>3&&!tropical?.64:1)
  const R=height*(n>3?.45+r()*.196:n<2?.236+.129*r():.39+.079*r())
  const theta=r()*Math.PI,offset=n/6,shade=.41+r()*.46
  for(let face=0;face<2;face++){
   const a=theta+face*Math.PI*.5,U=R*Math.cos(a),V=R*Math.sin(a),s=p.length/3
   const Y=y-(n>3?.272:.146)*height
   p.push(x-U,Y,z-V,x+U,Y,z+V,x+U,Y+height,z+V,x-U,Y+height,z-V)
   const left=offset+.002,right=offset+.164
   uv.push(left,0,right,0,right,1,left,1)
   idx.push(s,s+1,s+2,s,s+2,s+3)
   for(let n=0;n<4;n++){const q=(n<2?.18:1.55)*shade;tint.push(q,q,q*.859)}
  }
 }
 if(!p.length){map.dispose();mat.dispose();return null}
 const g=geometry({positions:new Float32Array(p),indices:new Uint32Array(idx),uv:new Float32Array(uv)})
 g.setAttribute('color',attr(new Float32Array(tint)))
 return new T.Mesh(g,mat)
}
function vines(c,o){
 const r=rng(c.seed+1307),N=noise(c.seed+912),el=document.createElement('canvas')
 el.width=768;el.height=384
 const g=el.getContext('2d')
 for(let j=0;j<3;j++){
  g.save();g.beginPath();g.rect(j*256,0,256,384);g.clip()
  for(let i=0;i<115;i++){
   const x0=j*256+12+232*r(),L=46+r()**3*320*(1-.63*Math.abs(x0-j*256-128)/128)
   const phase=r()*7,shine=.29+.58*r()+.1*j
   for(let h=3;h<L;h+=3+r()*1.5){
    const x=x0+Math.sin(phase+h*.047)*6+h*.015
    const light=shine*(.68+.54*r())*(h>18?.92:1.28)
    g.fillStyle='rgb('+Math.floor(113*light)+','+Math.floor(139*light)+','+Math.floor(53*light)+')'
    g.beginPath();g.ellipse(x,h,1.3+r()*2.9,3+6*r(),(r()-.5)*2,0,2*Math.PI);g.fill()
   }
  }
  g.restore()
 }
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.89,alphaTest:.39})
 mat.userData.own=[map]
 const p=[],I=[],uv=[]
 for(let i=0;i<4300*c.life&&p.length<12*580*c.life;i++){
  const u=Math.floor(r()*626)+2,v=Math.floor(r()*61)+10,k=(u*83+v)*3
  const x=o.positions[k],y=o.positions[k+1],z=o.positions[k+2]
  if(y<4||z<o.positions[k-1]+.17||N(x*.109,y*.129)<-.1||z<o.positions[k+5]-.22)continue
  const size=Math.min(c.height*.12,5)*(.28+.74*r()),dx=size*.34,dz=clamp(.17*(o.positions[k+251]-o.positions[k-247]),-.6,.6)
  const j=p.length/3,h=y+.14
  p.push(x-dx,h,z-dz-.36,x+dx,h,z+dz-.36,x-dx,h-size*.21,z-dz+.45,x+dx,h-size*.21,z+dz+.45,
   x-dx,h-size,z-dz+.26,x+dx,h-size,z+dz+.26)
  const l=Math.floor(3*r())/3+.003,b=l+.327
  uv.push(l,1,b,1,l,.79,b,.79,l,0,b,0)
  I.push(j,j+2,j+1,j+1,j+2,j+3,j+2,j+4,j+3,j+3,j+4,j+5)
 }
 if(!p.length){map.dispose();mat.dispose();return null}
 return new T.Mesh(geometry({positions:new Float32Array(p),indices:new Uint16Array(I),uv:new Float32Array(uv)}),mat)
}
