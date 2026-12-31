import {validate,version,template} from './hofplan.mjs'
// The workshop examples are ordinary jobs, editable and exportable as-is.
const reed={
 name:'Reedbank',format:version,light:23,
 ground:{style:'meadow',seed:1839,size:38,relief:1.04,wet:.28},
 items:[
  {id:'kate',name:'Thatched cottage',x:0,z:-1.64,plan:{...template('fachhaus'),covering:'thatch',height:2.71,roofAge:.83,rise:3.26,wet:.19,moss:.41,wear:.81}},
  {id:'wasser',name:'Draw well',x:-6.24,z:3.55,template:'well'},
  {id:'zaun',name:'Fieldstone boundary',x:.4,z:6.14,plan:{...template('flussmauer'),height:.95,points:[[-.98,.01,.74],[1.35,.04,.97],[4.43,-.23,1.12],[6.79,-.67,.824],[7.04,-3.97,.94]]}}
 ],
 strokes:[
  {mode:'path',power:.81,radius:1.17,points:Array.from({length:34},(_,i)=>[-1.59-.094*i+.42*Math.sin(.28*i),1.19+i*.29])},
  {mode:'path',power:.77,radius:.86,points:Array.from({length:14},(_,i)=>[-5.46+.298*i,3.55-.105*i+.32*Math.sin(i*.29)])},
  {mode:'raise',radius:1.53,power:.54,bank:{id:'zaun',side:1},points:Array.from({length:21},(_,i)=>[1+i*.17,6.51-.019*i])}
 ]
}
const ruin={
 name:'The Old Well',format:version,light:29,
 ground:{style:'leaves',seed:1381,size:38,relief:.81,wet:.31},
 items:[
  {id:'bogen',name:'Broken gable wall',x:-.65,z:-2.47,plan:{kind:'wall',height:4.26,thickness:.64,points:[[-6.56,3.55,1.38],[-6.18,0,3.58],[-2.2,-.12,5.07],[4.36,.06,3.03],[5.51,.39,2.1],[5.27,3.89,.9]],rock:'gneiss',bond:'river',trim:'stone',seed:275,coping:true,wear:.9,life:1,block:.32,moss:.59,wet:.28,
    openings:[{kind:'round',edge:1,at:2.38,width:1.37,sill:2.23},{kind:'arch',edge:2,at:1.66,width:1.29,height:2.66}],
    damage:[{kind:'push',radius:.52,force:.355,at:[3.02,.52,.33]},{kind:'erase',radius:.58,trail:[[-5.95,3.89,.29],[-4.96,4.12,.33]]},{kind:'push',radius:.54,force:.55,at:[5.27,1.46,2.56]}]}},
  {id:'quelle',name:'Old well',x:-3.94,z:2.11,template:'spring'},
  {id:'bett',name:'Foundations',x:1.64,z:3.69,plan:{...template('hofmauer'),points:[[-.37,.7,.74],[3.32,.56,1.08],[3.28,-1.69,.75]],height:.95,moss:.75,rock:'gneiss',damage:[{kind:'push',radius:.55,force:.29,at:[1.76,.7,.79]}]}}
 ],
 strokes:[{mode:'path',radius:1,power:.51,points:Array.from({length:37},(_,i)=>[-1.28+.162*i+.24*Math.cos(i*.19),-3.1+i*.206])}]
}
export const examples={
 reet:{site:reed,eye:[8.62,6.74,16.63],target:[-.91,2.27,-.095]},
 ruine:{site:ruin,eye:[6.72,6.76,14.4],target:[-.29,1.74,.12]}
}
export function courtyard(key){
 const {site,eye,target}=examples[key]
 return {target:'site',base:validate(site),view:{mode:'camera',eye,target}}
}
