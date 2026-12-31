import {labels} from './sorten.mjs'
import {templates,extent,title,footprint} from './hofplan.mjs'
import {soils} from './boden.mjs'
import {preview} from './vorschau.mjs'
import {shapes,library} from './naturplan.mjs'
import {limits} from './rezept.mjs'
const icons={
 clear:'M3 4h15v3L9 18H3zM9 18l3 3h10M4 10l9 7',
 nature:'M1 19 8 6l4 6 4-9 7 16zM5 12l4 1 1-3m0 9 2-7m2-4 3 2 2-1',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 go:'M4 12h16m-6-6 6 6-6 6',
 focus:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 cursor:'M6 2l13 13-6-.2 3.3 6-3 1.4-3-6.2L6 20z',
 wall:'M1 4h22v16H1zM1 9.3h22M1 14.7h22M7 4v5.3M17 4v5.3M12 9.3v5.4M7 14.7V20M17 14.7V20',
 house:'M2 10.1 12 2l10 8.1M4 8.8v12.4h16V8.8M10 21V14h4v7',
 ruin:'M2 21V5h6v4h4l-2 4 5 1 1-3h6v10zM3 10h5m-6 6h9m-4 0v5m7-3h8m-4-7v6M13 2l-2 3 4 1-1 3',
 well:'M1 9l5.8-7h10.4L23 9zM5 9v8m14-8v8m-7-8v5M3 17h18l1 5H2zM9 14h6',
 ground:'M1 8 12 2l11 6-11 6zM1 12l11 6 11-6M1 16l11 6 11-6',
 steps:'M5 17C3 8 9 5 10 10q.8 2-1.6 6.7L5 17ZM4.8 19.2l3.3-.1-.4 2.8-2.6.1zM14 11Q12 2 17 2c4.1 0 3 6.6.7 9.3zM14 13.4l3.2.3-.6 2.7-2.4-.3z',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9.7 9a2.43 2.43 0 1 1 3.16 2.35q-1 .4-1 2.1M12 17v.2',
 undo:'M9 4 3 9l6 5M3 9h9c6.4 0 10.1 3.8 9.1 10.6',
 redo:'M15 4l6 5-6 5m6-5h-9C5.6 9 1.9 12.8 2.9 19.6',
 duplicate:'M11 8h9q2 0 2 2v10q0 2-2 2H10q-2 0-2-2V10q0-2 3-2ZM5 16H4q-2 0-2-2V4q0-2 2-2h10q2 0 2 2v1',
 remove:'M3 6h18M10 3h4l1 3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 tune:'M3 6h10m3 0h5M3 12h3m4 0h11M3 18h11m4 0h3M13 4h3v4h-3ZM6 10h4v4H6Zm8 6h4v4h-4Z',
 more:'M5 9l7 7 7-7',
 save:'M12 2v13m-5-5 5 5 5-5M3 14v7h18v-7',
 file:'M2 6q0-2 2-2h5l2 3h9q2 0 2 2v10H2zM2 12h20',
 dice:'M12 1.5 22 7v11l-10 5-10-5V7zM2 7l10 5.3L22 7m-10 5.3V23M12 7v.3m-6 5v.3m3 3.4v.3m9-4v.3m-3 3.1v.3'
}
export const $=id=>document.getElementById(id)
export function svg(icon){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[icon]+'"/></svg>'}
export const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function initIcons(){
 document.querySelectorAll('i[data-icon]').forEach(x=>{x.outerHTML=svg(x.dataset.icon)})
}
const number=(n,k=2)=>n.toFixed(k)
const option=(id,name,on)=>'<option value="'+esc(id)+'"'+(on?' selected':'')+'>'+esc(name)+'</option>'
const drop=(name,key,v,opts)=>'<label><span>'+name+'</span><select data-k="'+key+'">'+Object.entries(opts).map(([k,label])=>option(k,label,v===k)).join('')+'</select></label>'
const toggle=(name,k,v)=>'<label><span>'+name+'</span><input type="checkbox" data-k="'+k+'" '+(v?'checked':'')+'></label>'
const btn=(a,t,c='plain')=>'<button data-act="'+a+'" class="'+c+'">'+t+'</button>'
const group=(label,inside,cls='')=>'<section class="group '+cls+'">'+(label?'<h3>'+label+'</h3>':'')+inside+'</section>'
const bits=(label,inside,id)=>'<details data-part="'+id+'" '+(id==='more'?'id="more"':'')+'><summary>'+label+'</summary>'+group('',inside)+'</details>'
const head=(s,m=false)=>'<div class="sect"><h2 class="'+(s.length>13?'long':'')+'">'+esc(s)+'</h2>'+(m?'<div class="row"><button title="Duplicate" data-act="copy">'+svg('duplicate')+'</button><button title="Delete" data-act="delete">'+svg('remove')+'</button></div>':'')+'</div>'
export const value=(n,unit)=>unit==='%'?Math.round(n*100)+' %':unit==='°'?Math.round(n)+'°':unit==='m'?number(n)+' m':String(n)
const val=(k,v,u='m')=>'<input type="text" inputmode="decimal" title="Enter value" class="val" data-k="'+k+'" data-u="'+u+'" value="'+value(v,u)+'">'
const boxes=(list)=>'<div class="pair">'+list.map(([text,k,v])=>'<label><span>'+text+'</span>'+val(k,v)+'</label>').join('')+'</div>'
const range=(t,k,v,min=0,max=1,step=.01,unit='%')=>'<label class="range"><span>'+t+'</span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" style="--pc:'+Math.max(0,Math.min(100,(v-min)/(max-min)*100))+'%" data-k="'+k+'" data-u="'+unit+'">'+val(k,v,unit)+'</label>'
export function editNumber(el){
 if(el.type==='checkbox')return el.checked
 if(el.type==='range')return +el.value
 if(!el.hasAttribute('data-u'))return el.value
 const raw=el.value.replace(/[m%°\s]/g,'').replace(',','.')
 if(!raw||!Number.isFinite(Number(raw)))throw Error('Enter a number.')
 return +raw/(el.dataset.u==='%'?100:1)
}
export function displayRange(el){
 el.style.setProperty('--pc',(+el.value-el.min)/(el.max-el.min)*100+'%')
 el.nextElementSibling.value=value(+el.value,el.dataset.u)
}
const selectBtns=(key,v,labels)=>'<div class="seg">'+Object.entries(labels).map(([k,t])=>'<button data-k="'+key+'" value="'+k+'" aria-pressed="'+(k===v)+'">'+t+'</button>').join('')+'</div>'
const bindings={mixed:'Patched',field:'Fieldstone',river:'River stones',slabs:'Layered stone',courses:'Dressed stone'}
const openingTypes={door:'Door',window:'Window',arch:'Arch',round:'Round window'}
function holes(p,u){
 const a=selectBtns('opening',u.opening,{...openingTypes,move:'Move',erase:'Remove',done:'Done'})
 let b=''
 if(p.openings?.length){
  const n=Math.min(u.slot,p.openings.length-1),o=p.openings[n]
  b=drop('Opening','slot',String(n),Object.fromEntries(p.openings.map((j,i)=>[i,(i+1)+' · '+openingTypes[j.kind]+' · Wall '+(j.edge+1)])))+
  range('Offset','hole.at',o.at,0,Math.hypot(...p.points[o.edge].slice(0,2).map((w,k)=>w-p.points[(o.edge+1)%p.points.length][k])),.01,'m')+
  range('Width','hole.width',o.width,.21,4,.01,'m')+(o.kind==='round'?'':range('Height','hole.height',o.height,.2,Math.max(p.height,2),.01,'m'))+
  range('Sill height','hole.sill',o.sill,0,Math.max(1,p.height-.72),.01,'m')+btn('eraseSlot','Delete opening')
 }
 return bits('Doors & windows',a+'<p>Click a wall to add an opening. Drag the handle along the wall to move it.</p>'+b,'openings')
}
const sections=(data,active)=>bits('Scene · '+data.items.length,'<div class="list full">'+data.items.map(o=>'<button data-act="go" data-id="'+o.id+'" aria-pressed="'+(o.id===active)+'">'+esc(o.name)+'</button>').join('')+'</div>','objects')
function building(data,o,u){
 const p=o.plan,well=p.kind==='well',closed=p.kind==='house',frame=p.trim==='frame'
 const [w,d]=well?[p.width,p.width]:extent(p.points).size
 const control=well?range('Ø','width',p.width,1.57,4.35,.01,'m'):boxes([...(w>.01?[['Width','sx',w]]:[]),...(d>.01?[['Depth','sz',d]]:[])])
 const a=head(title(p),true)+detailLink('Open in workshop')+group('Dimensions',control+range('Height','height',p.height,well?.48:.58,well?1.53:8,.01,'m')+range('Rotate','yaw',o.yaw,-180,180,1,'°'))
 let typ=''
 if(well)typ=drop('Type','style',p.style,{well:'Draw well',spring:'Spring well'})+range('Water','depth',p.depth,.098,p.style==='well'?.91:.54)
 else if(closed)typ=drop('Type','trim',p.trim,{frame:'Timber framing',stone:'Stone house',wood:'Timber frame'})+
  drop('Roof','roof',p.roof,{none:'Open',gable:'Gable roof',hip:'Pyramid roof',flat:'Flat roof',auto:'Auto'})
 else typ=drop('Bond','bond',p.bond,bindings)+drop('Top','crown',p.crown,{plain:'Straight',broken:'Ruin',battlements:'Battlements'})
 if(closed&&p.roof!=='none'){
  if(p.roof!=='flat')typ+=drop('Roofing','covering',p.covering,{shingles:'Wood shingles',thatch:'Thatch'})
  typ+=range('Roof age','roofAge',p.roofAge)
 }
 const b=group('Construction',typ+drop('Rock type','rock',p.rock,labels))
 const c=group('Surface',range('Weathering','wear',p.wear)+range('Moss','moss',p.moss)+range('Wetness','wet',p.wet)+btn('roll',svg('dice')+'Randomize','outline'),'finish')
 let options=(closed?drop('Bond','bond',p.bond,bindings):'')+
  (well?'':range('Wall thickness','thickness',p.thickness,.2,1.2,.01,'m'))+
  range('Stone size','block',p.block,.18,.81,.01,'m')+range('Growth','life',p.life)
 if(!well&&!closed&&p.crown!=='battlements')options+=toggle('Capstones','coping',p.coping)
 if(closed&&p.roof==='none')options+=drop('Wall top','crown',p.crown,{plain:'Straight',broken:'Ruin',gable:'Stone gable',battlements:'Battlements'})
 if(['gable','hip'].includes(p.roof)||p.crown==='gable')options+=range('Roof height','rise',p.rise,.25,6,.01,'m')
 if(frame)options+=drop('Bracing','brace',p.brace,{diagonal:'Diagonal',cross:'Crossed',knee:'Knee braces'})+range('Infill','bay',p.bay,.61,3.8,.01,'m')
 if(frame||p.trim==='wood')options+=toggle('Shutters','shutters',p.shutters)
 if(p.crown==='battlements')options+=range('Battlements','merlon',p.merlon,.44,1.58,.01,'m')+range('Offset','pitch',p.pitch,1.32,3.8,.01,'m')+toggle('Buttresses','buttress',p.buttress)+toggle('Wall walk','walk',p.walk)+range('Walkway width','walkWidth',p.walkWidth,.47,1.86,.01,'m')
 const transform=positionPanel(o)
 const visible=bits('Shape & details',options+'<label>Seed'+val('seed',p.seed,'')+'</label>','more')
 const dist=qualityPanel(u)
 return a+b+c+visible+transform+(!well?holes(p,u):'')+dist+sections(data,o.id)
}
function positionPanel(o){return bits('Placement','<label>Name<input type="text" maxlength="48" value="'+esc(o.name)+'" data-k="name"></label>'+boxes([['X','x',o.x],['Z','z',o.z]]) +btn('focus','Focus selection'),'pos')}
function qualityPanel(u){return bits('Detail & distance','<div id="cost"></div>'+drop('Detail','lod',String(u.lock),{'-1':'Auto',0:'L0 · Near',1:'L1 · Medium',2:'L2 · Distant',3:'L3 · Very far','-2':'Image · 144 views'})+'<div id="atlas"></div><div class="seg">'+btn('far','Far')+btn('focus','Near')+'</div>'+btn('atlas','Generate 144 views','outline')+btn('readAtlas','Open atlas'),'cost')}
const detailLink=(text,action='detail')=>btn(action,text+svg('go'),'detail-link')
function placeBrowser(u){
 const entries={...Object.fromEntries(Object.keys(library).map(k=>[k,library[k][0]])),house:'Timber framing',wall:'Wall run',ground:'Ground'}
 const bank=keys=>'<div class="catalog">'+keys.map(key=>'<button data-act="asset" data-key="'+key+'" aria-pressed="'+(key===u.asset)+'"><img alt="" src="'+preview[key]+'"><span>'+entries[key]+'</span></button>').join('')+'</div>'
 const p=u.pendingPlan,[w,d]=extent(footprint(p)).size
 return head('Nature & structures')+
 group('', '<p class="place-note">Click the terrain to place. Press Esc to stop.</p>'+
 detailLink('Edit preset','draft')+
 '<p>'+esc(title(p))+' · '+number(w)+' × '+number(d)+' m'+(p.scale!=null&&p.scale!==1?' · '+number(p.scale*100,1)+' %':'')+'</p>'+
 (p.recipe?.style==='coast'?'<p>The preview includes surf. Only rock and vegetation appear on the site.</p>':'')+
 btn('stop','Back to selection'))+
 group('Rocks',bank(['granite','sandstone','free','arete','gorge','shelter','coast']))+
 group('Structures & terrain',bank(['ruin','gate','house','wall','ground']))
}
function natural(data,o,u){
 const p=o.plan,r=p.recipe,stone=p.kind==='rock'
 const control=(name,k)=>{
  const [,low,high,step]=stone?[name,.25,10,.01]:limits(r.mode,k,r.style)
  return range(name,'recipe.'+k,r[k],low,high,step,'m')
 }
 const dimensions=p.scale===1?'':'<p>On site '+number(p.width)+' × '+number(p.depth)+' m · '+number(p.height)+' m tall</p>'
 return head(title(p),true)+detailLink('Open in workshop')+
 group('Shape',(stone?drop('Shape','recipe.kind',r.kind,shapes):'')+
 control(r.style==='coast'?'Section':'Width','width')+control('Depth','depth')+control('Height','height')+
 range('Scale','scale',p.scale,.005,p.recipe.style==='coast'?.2:3,.005)+dimensions+
 range('Embed depth','sink',p.sink,Math.min(-.5,p.sink),Math.min(12,Math.max(p.sink,2,p.height)),.01,'m')+
 range('Rotate','yaw',o.yaw,-180,180,1,'°'))+
 group('Material',drop('Rock type','recipe.rock',r.rock,labels)+
 range('Weathering','recipe.wear',r.wear)+range('Moss','recipe.moss',r.moss)+range('Wetness','recipe.wet',r.wet)+
 '<label>Seed'+val('recipe.seed',r.seed,'')+'</label>'+btn('roll',svg('dice')+'Randomize','outline'))+
 positionPanel(o)+qualityPanel(u)+sections(data,o.id)
}
export function inspector(data,u){
 const {tool,template:key,brush}=u,o=data.items.find(k=>k.id===u.selected)
 if(tool==='nature')return placeBrowser(u)
 if(tool==='select'&&o)return o.plan.recipe?natural(data,o,u):building(data,o,u)
 if(tool==='ruin'){
  const push=u.damageKind==='push',k=o?.plan.damage?.length||0
  return head('Ruin')+group('Demolition',selectBtns('damageKind',u.damageKind,{erase:'Eraser',push:'Push'})+
    '<p>'+(push?'Push a wall. A lower hit brings down more masonry above it.':'Drag across a wall, beam or roof. Release to cut out the marked section.')+'</p>'+
    range('Radius','damageRadius',u.damageRadius,.17,3.8,.01,'m')+(push?range('Force','force',u.force,.02,1):''))+
    group('Structure',o&&o.plan.kind!=='well'&&!o.plan.recipe?'<p><b>'+esc(o.name||title(o.plan))+'</b><br>'+(k?k+(k===1?' Edit':' Edits'):'Intact')+'</p>'+
     (k?btn('repair','Rebuild'):''):'<p>Click a house or wall in the scene.</p>')+
    group('Edit','<p>Each stroke is one step. Undo restores the last piece.</p>'+btn('stop','Back to selection'))
 }
 if(tool==='ground'||tool==='tracks'){
  const steps=tool==='tracks',g=data.ground
  const p=steps?selectBtns('brush',brush,{foot:'Footprint',path:'Trail',press:'Indent',lift:'Raise'}):selectBtns('brush',brush,{raise:'Raise',lower:'Lower',smooth:'Smooth',level:'Flatten',wet:'Moisten',dry:'Dry',mud:'Mud',path:'Trail'})
  const size=brush==='foot'?range('Stride','stride',u.stride,.3,1.2,.01,'m'):range('Radius','radius',u.radius,.19,7,.01,'m')
  const soil=drop('Ground','ground.style',g.style,Object.fromEntries(Object.entries(soils).map(([id,a])=>[id,a[0]])))
  const bank=!steps&&['raise','lower'].includes(brush)&&data.items.length?toggle('Facing side only','bank',u.bank)+'<p class="full">'+(u.bank?'Follow the gold edge along a wall. In plan view the pointer chooses the side.':'Brush freely. The foundation will be leveled again.')+'</p>':''
  return head(steps?'Tracks':'Ground')+detailLink('Edit ground profile','soil')+group('Brush',p+size+range('Strength','power',u.power,.03,1)+bank+toggle('25 cm grid','snap',u.snap))+
   group('Surface',soil+range('Moisture','ground.wet',g.wet)+range('Softness','ground.soft',g.soft)+range('Yielding','ground.press',g.press))+
   bits('Area & relief',range('Size','ground.size',g.size,8,90,1,'m')+range('Relief','ground.relief',g.relief,0,2.8)+range('Growth','ground.life',g.life)+range('Sun','light',data.light,6,79,1,'°')+btn('wipe','Clear brush strokes'),'terrain')+sections(data)
 }
 if(tool==='select')return head('Site')+detailLink('Search nature & structures','pickNature')+group('Scene',data.items.length?'<div class="list full">'+data.items.map(o=>'<button data-act="go" data-id="'+o.id+'">'+esc(o.name)+'</button>').join('')+'</div>':'<p>Choose Nature, House, Wall or Well to add your first object.</p>')+group('Surroundings',toggle('25 cm grid','snap',u.snap)+range('Sun','light',data.light,6,79,1,'°')+btn('plan','Plan view'))
 const list=Object.entries(templates).filter(([id,v])=>v.kind===tool)
 const mode=tool==='house'?{ready:'Preset',quick:'Rectangle',poly:'Freeform'}:tool==='wall'?{ready:'Preset',quick:'Line',poly:'Wall run'}:{ready:'Place'}
 const help=tool==='well'||u.draw==='ready'?'Click the terrain to place the preset.':u.draw==='quick'?'Hold the left mouse button and drag across the terrain.':'Click to place corners. Double-click or select Done to finish.'
 const active=u.draw==='poly'?'<div class="seg">'+btn('finish','Done','primary')+btn('stop','Cancel')+'</div>':''
 return head(({house:'House',wall:'Wall',well:'Well'})[tool])+detailLink('Edit preset','planDetail')+group('Create',selectBtns('draw',u.draw,mode)+'<p>'+help+'</p>'+active+toggle('25 cm grid','snap',u.snap))+
  group('Preset', '<div class="list full">'+list.map(([id,item])=>'<button value="'+id+'" data-k="template" aria-pressed="'+(id===key)+'">'+esc(item.label)+'</button>').join('')+'</div>')+sections(data)
}

