// Shape, grain in metres, scan substrate, mineral tint and water behaviour are independent.
export const kinds={
 basalt: ['Basalt','granite','dark_rock',1.25,.04,[.73,.79,.89],.053,[.29,.94,12,.54]],
 slate: ['Slate','gohrisch','dark_rock',1.5,.92,[.75,.92,1.12],.073,[.47,.91,18,.69]],
 gneiss: ['Gneiss','granite','seaside_rock',1.64,.42,[.86,.94,1.03],.124,[.39,.75,17,.62]],
 chalk: ['Chalk','limestone','rock_3',1.15,.22,[1.78,1.91,1.93],.044,[.48,.29,34,.81]],
 rhyolite: ['Rhyolite','granite','cliff_side',1.23,.20,[1.29,.81,.67],.089,[.42,.61,20,.62]],
 quartzite: ['Quartzite','limestone','rock_boulder_cracked',1.7,.12,[1.08,1.27,1.45],.145,[.24,.97,9,.48]],
 tuff: ['Volcanic tuff','sandstone','cliff_side',1.27,.53,[1.02,.92,.72],.192,[.53,.32,35,.83]],
 dolomite: ['Dolomite','limestone','seaside_rock',1.79,.61,[1.31,1.19,1.01],.084,[.42,.59,22,.75]]
}
export const newRocks=Object.fromEntries(Object.entries(kinds).map(([id,[label,parent,map,tile,bed,tint,grain]])=>[id,{label,parent,map,tile,bed,tint,grain}]))
export const absorption=Object.fromEntries(Object.entries(kinds).map(([id,[,,,,,,,[dark,film,seconds,dry]]])=>[id,{dark,film,seconds,dry}]))
export const labels={granite:'Granite',gohrisch:'Elbe sandstone',limestone:'Limestone',sandstone:'Sandstone',...Object.fromEntries(Object.entries(kinds).map(([id,[label]])=>[id,label]))}
export function facets(rock,x,y,z,a,b,c,fold,peel,runoff){
 const sin=Math.sin,abs=Math.abs
 const line=(q,w)=>Math.exp(-((sin(q)/w)**2))
 switch(rock){
  case 'basalt':{
   const edge=Math.max(abs(a),abs(.5*a+.866*c),abs(.5*a-.866*c),abs(b)*.92)
   return 1+.57*(1/Math.max(.7,edge)-1)-.047*line(6*y+.37*x+.19*fold,.21)+.026*runoff
  }
  case 'slate':return 1-.074*line(25*(y+.29*x-.03*z)+.26*fold,.47)+.024*sin(45*(y+.29*x))-.08*abs(c*b)
  case 'gneiss':return 1+.058*sin((y+.44*x+.17*z)*13+1.5*fold+.32*Math.sin(x*5))+.023*peel
  case 'chalk':return 1+.04*fold-.065*Math.max(0,-runoff-.05)-.06*line(4*x-1.6*z+.8*fold,.20)
  case 'rhyolite':return 1+.058*abs(fold)+.038*peel-.067*line(10*x+7*z-3*y+fold,.23)
  case 'quartzite':return 1+.025*peel-.048*line(5*y-3*x+2*z+.19*fold,.21)-.09*Math.max(0,abs(a+b*.44)-.74)
  case 'tuff':return 1-.11*Math.max(0,peel+fold*.53-.06)-.057*line(8*y+x+.5*fold,.34)
  case 'dolomite':return 1-.082*line(6*x-z+.31*fold,.22)-.042*line(7*y+.47*z,.26)
  default:return 1
 }
}
