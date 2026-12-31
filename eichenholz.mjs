import * as T from 'three/webgpu'
import {uv,attribute,positionWorld,cameraPosition,normalMap,parallaxDirection,vec3,vec2,float,mix,texture,positionLocal} from 'three/tsl'
import {fractureField} from './abbruch.mjs'
import {scan} from './naturlicht.mjs'
import {rng,clamp} from './reliefraum.mjs'
const V=(...a)=>new T.Vector3(...a),up=V(0,1,0)
// Grain coordinates are attached to a member in metres. Only the axial
// sampling changes. Every target ring is a subset of the previous ring.
export function carpentry(c){
 let zone='frame'
 const damage=fractureField(c),cutPanels=new Set()
 const cut=(p,pad=.058)=>damage&&damage.missing(p.x,p.y,p.z,pad)
 let rand=rng(c.seed+2671)
 const P=[],N=[],UV=[],A=[],I=[],plans=[],parts=[]
 const phase=()=>[rand()*7,rand()*8,.71+.53*rand()]
 const vertex=(p,n,u,v,material,kind)=>{
  P.push(...p);N.push(...n);UV.push(u,v);A.push(...material,kind)
 }
 const fixed=(start,center,levels,part)=>{
  plans.push({zone,item:parts.length,center:center.toArray(),levels})
  parts.push({start,end:P.length/3,...part})
  for(const id of levels[0])I.push(id)
 }
 function timber(a,b,width,height=width,guide=null,kind=0,broken=false){
  const axis=b.clone().sub(a),L=axis.length()
  if(L<.007||width<.004||height<.004)return
  const w=width*.5,h=height*.5,d=axis.normalize()
  let u=guide?.clone()||(Math.abs(d.y)>.98?V(1,0,0):up.clone().cross(d))
  u.addScaledVector(d,-u.dot(d)).normalize()
  if(u.lengthSq()<.5)u=V(0,0,1).cross(d).normalize()
  const v=d.clone().cross(u).normalize()
  const start=P.length/3,C=phase(),steps=zone==='roof'&&c.covering==='thatch'?(L>1.4?2:1):L>2.7?8:L>1.16?4:L>.58?2:1,bevel=Math.min(w*.246,h*.257,.021)*(.66+c.wear*.65)
  if(damage&&!broken){
   const parts=Math.ceil(L/.087),segs=[]
   let start=-1
   for(let j=0;j<=parts;j++){
    const solid=j<parts&&!cut(a.clone().lerp(b,(j+.5)/parts),Math.min(.27,Math.max(w,h)*.82))
    if(solid&&start===-1)start=j
    if(!solid&&start!==-1){segs.push([start/parts,j/parts]);start=-1}
   }
   if(segs.length!==1||segs[0][0]>0||segs[0][1]<1){
    const original=rand
    for(let i=0;i<12*(steps+1);i++)original()
    rand=rng(c.seed+Math.floor(a.x*1121+a.z*457+a.y*67))
    for(const [x,y] of segs)if((y-x)*L>Math.min(.099,L*.52))timber(a.clone().lerp(b,x),a.clone().lerp(b,y),width,height,guide,kind,true)
    rand=original
    return
   }
  }
  const ring=(x,y,z)=>a.clone().addScaledVector(u,x).addScaledVector(v,y).addScaledVector(d,z)
  const sum=2*(width+height),radius=Math.min(.012,w*.14,h*.14)*c.wear
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]],surface=[]
  for(let k=0;k<=steps;k++){
   const t=k/steps,z=t*L,off=(rand()-.5)*radius,off2=(rand()-.5)*radius
   const x=w+(rand()-.5)*radius,y=h+(rand()-.5)*radius,cut=[]
   let path=0
   for(let j=0;j<4;j++){
    const [sx,sy]=corners[j],[tx,ty]=corners[(j+1)%4]
    const normal=(j%2?u:v).clone().multiplyScalar(j%2?sx:sy)
    const size=j%2?height:width,ee=bevel*(.54+.89*rand()),ff=bevel*(.56+.83*rand())
    for(const [a0,b0,da,db,s] of [[sx,sy,(tx-sx)*.5*ee,(ty-sy)*.5*ee,ee],[tx,ty,(sx-tx)*.5*ff,(sy-ty)*.5*ff,size-ff]]){
     const x1=off+a0*x+da,y1=off2+b0*y+db
     const p=ring(x1,y1,z)
     cut.push({p,n:normal,u:path+s,x:x1,y:y1})
    }
    path+=size
   }
   cut.push({...cut[0],u:cut[0].u+sum})
   surface.push(cut)
   for(const f of cut)vertex(f.p,f.n,f.u,z,C,kind)
  }
  for(const k of [0,steps]){
   const n=d.clone().multiplyScalar(k?1:-1)
   for(let j=0;j<8;j++){
    const f=surface[k][j]
    vertex(f.p,n,f.x,f.y,C,1)
   }
  }
  const cap=start+(steps+1)*9,levels=[1,2,4,8].map(stride=>{
   const ids=[]
   for(let m=0;m<steps;m+=stride){
    const a=start+9*m,b=start+9*Math.min(steps,m+stride)
    for(let i=0;i<8;i+=(stride===8?2:1))ids.push(a+i,a+i+1,b+i+1,a+i,b+i+1,b+i)
   }
   for(let k=1;k<7;k++)if(stride!==8||k===2||k===4)ids.push(cap,cap+k+1,cap+k,cap+8,cap+8+k,cap+9+k)
   return ids
  })
  fixed(start,a.clone().lerp(b,.5),levels,{steps})
 }
 // Tiles and split boards keep the same knot, grain and ink at all distances.
 // Fixed UV seams are intentional along the shake edges.
 // Split sheet surfaces only across the breach. Sampling and grain
 // coordinates stay attached to the original uncut surface.
 function sheet(a,b,d,f,n,C,kind,uvs,depth=0){
  const k=P.length/3,mid=a.clone().add(b).add(d).add(f).multiplyScalar(.25)
  const w=Math.max(a.distanceTo(b),d.distanceTo(f)),h=Math.max(a.distanceTo(f),b.distanceTo(d))
  if(depth<11&&Math.max(w,h)>.183){
   const pts=[a,b,d,f,mid]
   let hits=pts.filter(p=>cut(p)).length
   if(hits===5)return
   if(hits||Math.max(w,h)>.32&&damage.strokes.some(q=>{
    const d=Math.hypot(q.x-mid.x,q.z-mid.z),rad=.51*Math.hypot(w,h)
    if(q.bottom>mid.y+rad)return false
    return q.push?d<rad+q.w+.09+Math.min(3.9*q.f,(mid.y+rad-q.bottom)*q.fan):Math.hypot(d,q.y-mid.y)<rad+q.w+.12
   })){
    const [A,B,D,F]=uvs
    const half=(p,q)=>p.map((v,i)=>(v+q[i])*.5)
    if(w>h){
     const u=a.clone().lerp(b,.5),v=f.clone().lerp(d,.5),U=half(A,B),V=half(F,D)
     sheet(a,u,v,f,n,C,kind,[A,U,V,F],depth+1)
     sheet(u,b,d,v,n,C,kind,[U,B,D,V],depth+1)
    }else{
     const u=a.clone().lerp(f,.5),v=b.clone().lerp(d,.5),U=half(A,F),V=half(B,D)
     sheet(a,b,v,u,n,C,kind,[A,B,V,U],depth+1)
     sheet(u,v,d,f,n,C,kind,[U,V,D,F],depth+1)
    }
    return
   }
  }
  // Extra components carry the interpolated reed normal, shade and cut face.
  // Subdivision uses the same coordinates on the two sides of each cut.
  const emit=(p,r)=>{
   if(r.length===2)return vertex(p,n,r[0],r[1],C,kind)
   const normal=V(r[2],r[3],r[4])
   vertex(p,normal.lengthSq()>.0001?normal.normalize():n,r[0],r[1],[0,r[6],r[5]],kind)
  }
  const corners=[a,b,d,f],taken=corners.map(v=>!!cut(v)),count=taken.filter(Boolean).length
  if(count===4)return
  if(count){
   // Find the actual intersection of the moving brush and the piece.
   // Keep the original UV field and expose fibres in the cross section.
   const lip=[]
   for(let j=0;j<4;j++){
    const next=(j+1)%4
    if(!taken[j])emit(corners[j],uvs[j])
    if(taken[j]===taken[next])continue
    let l=0,r=1
    for(let b=0;b<7;b++){
     const v=.5*(l+r)
     if(!!cut(corners[j].clone().lerp(corners[next],v))===taken[j])l=v;else r=v
    }
    const t=.5*(l+r),p=corners[j].clone().lerp(corners[next],t)
    const coords=uvs[j].map((s,k)=>s+(uvs[next][k]-s)*t)
    emit(p,coords);lip.push(p)
   }
   const ids=[]
   for(let v=k+2;v<P.length/3;v++)ids.push(k,v-1,v)
   if(kind===3&&lip.length===2&&n.y>.113&&C[2]>.81){
    const shift=V(.009,-.296,-.006),across=lip[1].clone().sub(lip[0]),plane=across.clone().cross(shift).normalize(),L=across.length()
    if(L>.001&&plane.lengthSq()>.9){
     const dark=[0,0,.49],from=P.length/3
     for(const [i,uv] of [[0,0],[1,0],[1,1],[0,1]])vertex(lip[i].clone().addScaledVector(shift,uv),plane,i*L,uv*.296,dark,3)
     ids.push(from,from+1,from+2,from,from+2,from+3)
    }
   }
   fixed(k,mid,[ids,ids,ids,ids],{})
   return
  }
  if(cut(mid))return
  for(const [i,p] of corners.entries())emit(p,uvs[i])
  const ids=[k,k+1,k+2,k,k+2,k+3]
  fixed(k,mid,[ids,ids,ids,ids],{})
 }
 function board(a,b,d,f,s,t,under=false){
  const k=P.length/3,C=phase(),n=b.clone().sub(a).cross(d.clone().sub(a)).normalize()
  if(n.lengthSq()<.01)n.copy(f).sub(d).cross(a.clone().sub(d)).normalize()
  if(n.y<-.01)n.negate()
  if(n.lengthSq()<.01)return
  if(under)C[2]*=.45
  const coords=[[0,0],[s,0],[s,t],[0,t]]
  if(damage)return sheet(a,b,d,f,n,C,2,coords)
  for(const [i,p] of [a,b,d,f].entries())vertex(p,n,...coords[i],C,2)
  const ids=[k,k+1,k+2,k,k+2,k+3]
  fixed(k,a.clone().lerp(d,.5),[ids,ids,ids,ids],{})
 }
 // Three strips share the same chipped edge. The two bottom strips
 // use separate normals. Only this narrow bevel morphs between LODs.
 function shake(a,b,d,f,depth,chip,shade=1){
  const k=P.length/3,wood=phase(),w=a.distanceTo(b),len=a.distanceTo(f)
  if(w<.001||len<.003)return
  const n=b.clone().sub(a).cross(f.clone().sub(a)).normalize()
  if(n.y<0)n.negate()
  const front=a.clone().sub(f).normalize(),bevel=front.clone().addScaledVector(n,.94).normalize()
  if(n.lengthSq()<.5)return
  wood[2]=(.78+.36*rand())*shade
  const mid=.24+.54*rand(),stagger=(rand()-.5)*.032
  const notch=.021+.055*rand(),sag=rand()
  if(damage&&cut(a.clone().lerp(d,.5),.015))return
  const knots=chip&&w>.13?[[0,0],[mid-.081,stagger],[mid,notch],[mid+.049,stagger-.003],[1,0]]:
   sag<.59?[[0,0],[mid,stagger],[1,0]]:[[0,0],[1,0]]
  const starts=[],m=knots.length
  for(let row=0;row<3;row++){
   const tone=wood.slice();if(row>0)tone[2]*=.86
   starts.push(P.length/3)
   for(const [u,draw] of knots){
    const p=a.clone().lerp(b,u).addScaledVector(front,-draw)
    if(row===2)p.y-=depth
    vertex(p,row?bevel:n,u*w,draw-(row===2?depth:0),tone,2)
   }
  }
  const cap=P.length/3
  vertex(d,n,w,len,wood,2);vertex(f,n,0,len,wood,2)
  const levels=[],collapse=[]
  for(let j=0;j<4;j++){
   const ids=[],indices=[]
   for(let q=0;q<m;q++)if(q===0||q===m-1||j===0||j===1&&q===Math.floor(m/2))indices.push(q)
   const map=[]
   for(let row=0;row<3;row++)for(let q=0;q<m;q++){
    let r=q
    while(!indices.includes(r))r--
    map.push(starts[row===2&&j===3?1:row]+r)
   }
   for(let i=1;i<indices.length;i++)ids.push(k+indices[i-1],k+indices[i],cap+1)
   ids.push(k+m-1,cap,cap+1)
   if(j!==3)for(let i=1;i<indices.length;i++){
    const u=starts[1]+indices[i-1],v=starts[1]+indices[i]
    ids.push(u,u+m,v,v,u+m,v+m)
   }
   levels.push(ids);collapse.push(map)
  }
  fixed(k,a.clone().lerp(d,.5),levels,{collapse})
 }
 function reeds(bottom,top,shade,guide,owner=null){
  const k=P.length/3,m=bottom.length,n=m-1,levels=[],collapse=[]
  const axis=bottom[n].p.clone().sub(bottom[0].p)
  const F=axis.clone().cross(top[0].p.clone().sub(bottom[0].p)).normalize()
  const back=bottom[0].flip??(F.dot(guide)<0)
  if(damage){
   const near=bottom.some((v,i)=>{
    const a=top[i].p,b=v.p
    if(cut(a)||cut(b))return true
    for(let j=1;j<12;j++)if(cut(a.clone().lerp(b,j/12)))return true
    return false
   })
   if(near){
    if(owner)cutPanels.add(owner)
    for(let j=0;j<n;j++){
     const ring=back?[bottom[j+1],bottom[j],top[j],top[j+1]]:[bottom[j],bottom[j+1],top[j+1],top[j]]
     sheet(...ring.map(v=>v.p),back?F.clone().negate():F,[0,0,shade],3,ring.map(v=>[v.s,v.t,...v.dir,v.shade,v.cutEnd??0]))
    }
    return
   }
  }
  for(let i=0;i<m;i++){
   for(const v of [bottom[i],top[i]])vertex(v.p,v.dir,v.s,v.t,[0,v.cutEnd??0,v.shade],3)
  }
  for(const stride of [1,2,4,8]){
   const ids=[],map=[]
   for(let j=0;j<=n;j++){
    const prev=k+2*(j-j%stride)
    map.push(prev,prev+1)
    if(j>=n||j%stride)continue
    const a=prev,b=a+stride*2
    if(!back)ids.push(a,b,a+1,b,b+1,a+1)
    else ids.push(a,a+1,b,b,a+1,b+1)
   }
   levels.push(ids);collapse.push(map)
  }
  fixed(k,owner??bottom[n/2].p.clone().lerp(top[n/2].p,.5),levels,{collapse,owner})
 }
 function peg(a,d,r=.016){
  const k=P.length/3,C=phase();C[2]*=.74
  if(cut(a))return
  const n=d.clone().normalize(),u=up.clone().cross(n).normalize(),v=n.clone().cross(u).normalize()
  if(u.lengthSq()<.4)return
  const ids=[]
  for(let j=0;j<8;j++){
   const t=Math.PI*.25*j,x=r*Math.cos(t),y=r*Math.sin(t)
   const p=a.clone().addScaledVector(u,x).addScaledVector(v,y)
   vertex(p,n,x,y,C,1)
   if(j>1)ids.push(k,k+j-1,k+j)
  }
  // Oak dowels narrower than one pixel first lose their bevel, then
  // retract to a point. Only their painted end grain is visible.
  fixed(k,a,[ids,ids,[k,k+2,k+4,k,k+4,k+6],[]],{pin:a.toArray()})
 }
 function finish(){
  if(!I.length)return null
  // Only the panels intersected by a cut need an unchanged seam.
  if(cutPanels.size)for(const p of plans){
   const part=parts[p.item]
   if(!cutPanels.has(part.owner))continue
   p.levels=Array(4).fill(p.levels[0]);part.collapse=null
  }
  const main=new T.BufferGeometry(),positions=new Float32Array(P),textures=new Float32Array(UV),normals=new Float32Array(N)
  const source=[positions,textures,normals],live=[],index=new (P.length>196605?Uint32Array:Uint16Array)(I)
  for(const [name,src,n] of [['position',positions,3],['uv',textures,2],['normal',normals,3]]){
   const arr=new T.BufferAttribute(src.slice(),n).setUsage(T.DynamicDrawUsage)
   main.setAttribute(name,arr);live.push(arr)
  }
  main.setAttribute('lumber',new T.Float32BufferAttribute(A,4))
  main.setIndex(new T.BufferAttribute(index,1));main.computeBoundingBox();main.computeBoundingSphere()
  let first=positions.length,last=-1
  const place=(i,level,t)=>{
   const {start,steps,pin,collapse}=parts[i]
   if(collapse){
    const a=collapse[level],b=collapse[Math.min(3,level+1)]
    // Only the reed bundles have a continuous normal across the bevel.
    // Keep the purposeful split normals on individual shingle ends.
    const fields=parts[i].owner?3:2
    for(let j=0;j<a.length;j++){
     for(let q=0;q<fields;q++){
      const {array,itemSize:w}=live[q],src=source[q]
      for(let u=0;u<w;u++)array[(start+j)*w+u]=src[a[j]*w+u]*(1-t)+src[b[j]*w+u]*t
     }
    }
    first=Math.min(first,start);last=Math.max(last,start+a.length)
    return
   }
   if(pin){
    const e=level>=2?1:level===1?t:0,shrink=level===3?1:level===2?t:0
    for(let j=0;j<8;j++){
     const x=start+j,y=x-j%2
     for(let q=0;q<3;q++)live[0].array[x*3+q]=(positions[x*3+q]*(1-e)+positions[y*3+q]*e)*(1-shrink)+pin[q]*shrink
     for(let q=0;q<2;q++)live[1].array[x*2+q]=(textures[x*2+q]*(1-e)+textures[y*2+q]*e)*(1-shrink)
    }
    first=Math.min(first,start);last=Math.max(last,start+8)
    return
   }
   if(!steps)return
   const s=1<<level
   for(let j=1;j<steps;j++){
    const a=j-j%s,b=j-j%(s*2),mix=t
    for(let u=0;u<3;u++){
     const {array,itemSize:w}=live[u],src=source[u]
     const k=(start+j*9)*w,A=(start+a*9)*w,B=(start+b*9)*w
     for(let q=0;q<9*w;q++)array[k+q]=src[A+q]*(1-mix)+src[B+q]*mix
    }
   }
   // Pair the chamfers on the two end rings without averaging the
   // adjacent face normals. Grain coordinates run in local metres.
   // Duplicate end vertices keep the seam at fibre length zero.
   const corner=level===3?1:level===2?t:0
   const cap=start+(steps+1)*9
   for(const k of [0,1]){
    const r=start+9*k*steps,o=cap+k*8
    for(let j=0;j<=8;j++){
     const other=j%2===1?(j+1)%8:(j+7)%8
     for(let u=0;u<3;u++){
      const n=(r+j)*3+u,v=(r+other)*3+u
      const x=positions[n]*(1-.5*corner)+positions[v]*.5*corner
      live[0].array[n]=x
      if(j<8)live[0].array[(o+j)*3+u]=x
     }
     if(j<8)for(let u=0;u<2;u++){
      const n=(o+j)*2+u,v=(o+other)*2+u
      live[1].array[n]=textures[n]*(1-.5*corner)+textures[v]*.5*corner
     }
    }
   }
   if(steps===8&&level===2&&t>0){
    const a=live[0].array
    for(let j=0;j<27;j++){
     const x=3*start+j
     a[x+108]=positions[x+108]*(1-t)+a[x]*t
    }
   }
   first=Math.min(first,start);last=Math.max(last,cap+16)
  }
  function flush(){
   if(last<=first)return
   for(const arr of live){
    arr.clearUpdateRanges();arr.addUpdateRange(first*arr.itemSize,(last-first)*arr.itemSize);arr.needsUpdate=true
   }
   first=positions.length;last=-1
  }
  function restore(){
   const g=new T.BufferGeometry()
   for(const [name,a,w] of [['position',positions,3],['uv',textures,2],['normal',normals,3]])g.setAttribute(name,new T.BufferAttribute(a,w))
   g.setAttribute('lumber',main.attributes.lumber);g.setIndex(new T.BufferAttribute(index,1));return g
  }
  main.userData.fixedSets=plans
  main.userData.adjust={place,flush,restore,bytes:source.reduce((n,a)=>n+a.byteLength,0)}
  return main
 }
 return {timber,board,shake,reeds,finish,peg,zone:name=>{zone=name}}
}

// A short height search is only visible at arm's length. Its maximum
// displacement is 2.4 mm. Grain is longitudinal even on a diagonal brace.
export async function oak(c){
 const roofAge=c.roofAge??.79,reed=c.covering==='thatch'&&['gable','hip'].includes(c.roof)
 const roofSource=reed?'thatch_roof_angled':'weathered_brown_planks'
 const [wood,norm,h,arm,board,planks]=await Promise.all([
  scan('rough_wood'),scan('rough_wood','nor_gl'),scan('rough_wood','Displacement'),scan('rough_wood','arm'),
  scan(roofSource),scan(roofSource,'nor_gl')
 ])
 const v=attribute('lumber','vec4'),P=uv(),end=v.w.sub(1).abs().oneMinus().clamp(),shake=v.w.sub(1).clamp()
 const world=positionWorld,near=world.sub(cameraPosition).length().smoothstep(1.29,5.67).oneMinus()
 const primary=P.mul(vec2(1.851,1.176)).add(v.xy)
 const grain=texture(wood,primary.mul(.284)).rgb
 const warp=grain.r.sub(.115).mul(.033).add(primary.y.mul(6.31).add(v.x).sin().mul(.003))
 const q=primary.add(vec2(warp.add(primary.y.mul(.078)),0))
 const dir=parallaxDirection.xy.div(parallaxDirection.z.abs().max(.413)).mul(near).mul(end.oneMinus()).mul(vec2(.0046,.00293))
 const p0=texture(h,q).r.sub(.525)
 const p1=texture(h,q.add(dir.mul(p0))).r.sub(.525)
 const a=q.add(dir.mul(p0.add(p1).mul(.5)))
 const b=a.mul(vec2(1.193,.892)).add(v.xy.mul(1.717))
 const phase=a.y.mul(2.71).add(v.x.mul(3)).sin().smoothstep(-.478,.438)
 const fibres=mix(texture(wood,a),texture(wood,b),phase),d=mix(texture(norm,a).xy,texture(norm,b).xy,phase).sub(.5),material=texture(arm,a)
 const warpReed=reed?vec2(P.y.mul(2.31).add(P.x.mul(4.44)).sin().mul(.008),P.x.mul(3.9).sin().mul(.045).add(P.x.mul(1.13).cos().mul(.13))):null
 const boardUV=reed?P.add(warpReed).mul(vec2(.432,.368)).add(vec2(.027,.069)):vec2(P.y.mul(.611).add(v.y),P.x.mul(.345).add(v.x.mul(12).floor().add(.12).div(12)))
 const outer=texture(board,boardUV),rough=texture(planks,boardUV).xy.sub(.5)
 const split=texture(h,vec2(a.x.mul(1.24),a.y.mul(.37))).r.smoothstep(.262,.449).oneMinus()
 const age=grain.g.smoothstep(.029,.247).mul(.54).add(.29).mul(.84*c.wear)
 const light=positionLocal.y.smoothstep(.014,.738)
 const rot=light.oneMinus().mul(.581).add(.51).mul(c.wet)
 const grainTint=mix(vec3(.921,.636,.392),vec3(.805,.835,.836),age)
 const timber=fibres.rgb.mul(grainTint).mul(.88).mul(split.mul(-.659).add(1))
 const s=P.add(vec2(.031,.01).mul(v.xy.cos()))
 const rings=s.length().mul(1364).add(grain.r.mul(58)).sin().mul(.18).add(.84)
 const ends=fibres.rgb.mul(.34).add(vec3(.112,.079,.047)).mul(rings)
 // Moss and rain staining cross several shakes. The wood grain and
 // the bevel shadows remain pinned to each board, including on the hips.
 const stainUV=vec2(positionLocal.x.add(positionLocal.z.mul(.37)),positionLocal.z.add(positionLocal.y.mul(.54))).mul(.196)
 const lichen=texture(arm,stainUV).g.add(texture(h,stainUV.mul(.67)).r.mul(.7)).sub(.331)
 const runoff=vec2(positionLocal.x.add(positionLocal.z.mul(.197)).mul(.72),positionLocal.y.mul(.081))
 const runoff2=vec2(positionLocal.z.sub(positionLocal.x.mul(.237)).mul(.81),positionLocal.y.mul(.093))
 const wash=texture(h,runoff).r.mul(.58).add(texture(h,runoff2).r.mul(.42))
 // Reed bundles get their own patina. The longitudinal saw cuts of
 // the old oak scan used to repeat as pale grooves across the roof.
 const flow=reed?P.x.mul(4.21).add(P.y.mul(.77).sin().mul(.48)).add(P.x.mul(2.16).sin().mul(1.7)):null
 const reedAge=reed?P.y.mul(2.73).add(flow.mul(.349)).sin().mul(.074).add(flow.mul(1.92).sin().mul(.069)).add(flow.sin().mul(.098)).add(.519).add(outer.g.sub(.094).mul(.67)):null
 const streak=reed?reedAge.smoothstep(.26,.86):wash.smoothstep(.435,.615)
 const mottled=texture(h,stainUV.mul(1.36)).r.add(grain.r.mul(.46)).smoothstep(.412,.728)
 const bleed=mottled.mul(.52).add(streak.mul(.51)).clamp()
 const tide=reed?P.y.mul(1.16).add(P.x.mul(1.453).sin()).cos().mul(.063).add(streak.mul(.66)).add(.218):bleed
 const dark=tide.mul(roofAge).mul(reed?.57:.55).oneMinus()
 const damp=reed?P.y.mul(.91).add(P.x.mul(1.83).sin()).cos().mul(.16).add(reedAge.mul(.42)):lichen.add(grain.g.mul(.41)).add(bleed.mul(.21)).smoothstep(.862,1.281).mul(roofAge*(.28+.57*(c.moss??.19)))
 const grey=mix(vec3(1.19,.836,.486),vec3(.731,.825,.943),streak.mul(.37).add(.76).mul(roofAge).clamp())
 const straw=mix(vec3(1.542,1.162,.73),vec3(.863,.857,.795),streak.mul(.39).add(.622).mul(roofAge).clamp())
 const weather=reed?mix(straw,vec3(.339,.423,.177),damp.add(tide.mul(.81)).smoothstep(.785,1.247).mul(Math.min(1,roofAge*(.42+.92*(c.moss??.19))))):mix(grey,vec3(.451,.539,.283),damp)
 const butt=reed?v.z.smoothstep(.35,.91).mul(.21).add(.78):P.y.smoothstep(-.012,.078).mul(.21).add(.79)
 const crack=texture(h,vec2(P.x.mul(3.38),P.y.mul(.317)).add(v.xy)).r.smoothstep(.284,.425).oneMinus()
 const cover=outer.rgb.mul(weather).mul(butt).mul(dark)
 // No new texture read for the chopped ends. Packed end weights are
 // restricted to the rolled eave. Modulate them with the same reed scan.
 const stem=reed?v.y.add(rough.x.mul(.68)).sub(outer.g.mul(.47)).smoothstep(.231,.703):null
 const endsLight=reed?rough.y.mul(.83).add(d.x.mul(1.37)).add(rough.x.mul(d.y).mul(4.4)).add(.97).clamp(.19,1.51):null
 const stubble=reed?mix(outer.rgb,vec3(.236,.178,.111),.46).mul(endsLight).mul(dark).mul(vec3(1.142,1.013,.894)):null
 const top=reed?mix(cover.mul(1.08),stubble,stem):cover.mul(fibres.g.mul(1.62).add(.906)).mul(split.mul(-.683*roofAge).add(1)).mul(crack.mul(-.64*roofAge).add(1))
 const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
 mat.colorNode=mix(mix(timber,ends,end),top,shake).mul(v.z).mul(light.mul(.49).add(.51)).mul(rot.mul(-.61).add(1))
 const woodGloss=material.g.mul(.35).add(.523).sub(rot.mul(.339)).add(shake.mul(.16*roofAge)).clamp(.27,.97)
 mat.roughnessNode=reed?mix(woodGloss,streak.mul(.071).add(.819).sub(rot.mul(.216)),shake):woodGloss
 const cavity=material.r.mul(.67).add(.33).mul(split.mul(-.317).add(1))
 mat.aoNode=reed?mix(cavity,outer.r.mul(1.691).add(.742).clamp(.72,1),shake):cavity
 const faceNormal=reed?mix(rough.mul(2.25+roofAge*.78),rough.yx.mul(1.92).add(d.mul(2.6)),stem):d.mul(.51+roofAge*.98).add(vec2(rough.y,rough.x).mul(1.71+roofAge*.77))
 const normal=mix(d.mul(vec2(2.26,1.79)),faceNormal,shake)
 mat.normalNode=normalMap(vec3(normal,float(1)).normalize().mul(.5).add(.5))
 return mat
}
