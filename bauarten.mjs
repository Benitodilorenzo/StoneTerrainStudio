import {sampleHouse,sampleWall} from './bauplan.mjs'
export const vorlagen={
 fachhaus:['Timber frame · Old inn',{kind:'house',trim:'frame',brace:'diagonal',shutters:true,bay:1.55,bond:'river',seed:683,rock:'gneiss',roof:'gable',points:[[-4.7,2.94],[4.7,2.94],[4.7,-2.94],[-4.7,-2.94]],height:3.18,rise:2.41,thickness:.39,wear:.72,moss:.22,wet:.13,life:.97,openings:[{edge:0,kind:'door',at:3.053,width:1.116,height:2.137},{edge:0,kind:'window',at:5.72,sill:1.04,width:1.221,height:.932},{edge:0,kind:'window',at:7.69,sill:1.07,width:.793,height:.892},{edge:1,kind:'window',at:3.04,width:1.17,height:1.026},{edge:2,kind:'window',at:4.96,width:1.3,height:1.136},{edge:3,kind:'window',at:2.47,width:.831}]}],
 fachhof:['Timber frame · Toll house',{kind:'house',trim:'frame',brace:'cross',bay:1.98,bond:'slabs',seed:1478,rock:'granite',roof:'hip',points:[[-3.4,3.3],[3.4,3.3],[3.4,-3.3],[-3.4,-3.3]],height:5.55,rise:2.88,thickness:.42,wear:.51,moss:.31,life:.74,openings:[{edge:0,kind:'arch',at:3.4,width:1.662,height:2.38},...[0,1,2,3].flatMap(edge=>[1.579,4.889].map(at=>({edge,kind:'window',at,sill:3.3,width:1.101,height:1.202}))),{edge:1,kind:'window',at:2.973,sill:1.12,width:1.19,height:.904}]}],
 ringmauer:['Curtain wall · Gneiss',{kind:'wall',height:5.28,thickness:1.04,crown:'battlements',rock:'gneiss',bond:'mixed',seed:574,block:.42,points:[[-12,-2.8],[-5,1.67],[6.62,1.67],[11,-1.23]],wear:.75,moss:.47,life:.88,openings:[{edge:1,kind:'arch',at:4.71,width:2.41,height:3.47},{edge:0,kind:'window',width:.245,at:1.98,sill:2.2,height:1.1},{edge:1,kind:'window',width:.22,at:7.18,sill:2.06,height:.93}]}],
 bergfried:['Keep · Limestone',{kind:'house',height:7.84,thickness:1.14,crown:'battlements',roof:'none',rock:'limestone',bond:'courses',seed:4875,block:.34,points:[[-4,3.48],[4,3.48],[4,-3.48],[-4,-3.48]],pitch:1.99,merlon:1.058,walkWidth:1.05,wear:.45,moss:.19,life:.68,buttress:false,openings:[{edge:0,kind:'arch',at:4,width:1.49,height:2.71},...[0,1,2,3].flatMap(edge=>[1.9,edge%2?5:6.1].map(at=>({edge,kind:'window',at,sill:4.36,height:1.37,width:.246}))),{edge:1,kind:'window',at:3.47,width:.29,height:1.03,sill:1.86}]}],
 flussmauer:['Orchard · Rounded river stones',{kind:'wall',bond:'river',trim:'stone',rock:'granite',seed:882,points:[[-5,-.4],[-2.2,1.26],[1.2,1.44],[4.3,.57]],height:1.26,thickness:.584,block:.34,wear:.66,moss:.33,wet:.17,life:1}],
 fischerhuette:['Fishing hut · River stones',{...sampleHouse,height:2.55,seed:502,rock:'gneiss',bond:'river',trim:'stone',block:.43,wear:.57,moss:.21,life:1}],
 feldhaus:['Fieldstone house · Granite',{...sampleHouse,bond:'field',trim:'stone',height:2.52,roof:'none',rise:1.55,block:.41,rock:'granite',moss:.26,wear:.61,life:1,openings:[{edge:0,kind:'door',at:2.1,width:.97,height:1.89},{edge:0,kind:'window',at:5.76,width:.78,height:.62},{edge:1,kind:'window',at:2.65,width:.7}]}],
 kuestenhof:['Coastal farmhouse · Slab masonry',{kind:'house',bond:'slabs',trim:'stone',rock:'slate',points:[[-5.7,2.4],[5.7,2.4],[5.7,-2.4],[-5.7,-2.4]],height:2.21,rise:1.72,crown:'gable',thickness:.73,roof:'none',block:.36,moss:.41,wear:.72,openings:[{edge:0,kind:'door',at:4.71,height:1.83,width:.91},{edge:0,kind:'window',at:8.63,width:.69,height:.62},{edge:0,kind:'window',at:1.43,width:.65,height:.66}]}],
 kalkhof:['Courtyard house · Limestone',{kind:'house',bond:'courses',trim:'stone',rock:'limestone',points:[[-4,3],[4,3],[4,-3],[-4,-3]],height:4.19,rise:2.18,crown:'gable',roof:'none',block:.22,wear:.43,moss:.12,openings:[{edge:0,kind:'arch',at:4,width:1.26,height:2.53},{edge:0,kind:'window',at:1.41,width:.88,height:1.37},{edge:0,kind:'window',at:6.59,width:.88,height:1.37},{edge:1,kind:'round',at:3,sill:2.3,width:1.04}]}],
 hofmauer:['Pasture wall · Sloping coping',{kind:'wall',bond:'field',trim:'stone',coping:true,rock:'gneiss',points:[[-5,-1],[-1.2,1.3],[3.1,1.34],[5.15,.47]],height:1.13,thickness:.56,block:.3,wear:.65,moss:.43,life:1}],
 bergtor:['Mountain gate · Wedge stones',{...sampleWall,crown:'broken',trim:'stone',bond:'slabs',rock:'gohrisch',wear:.71,moss:.36,life:.94}],
 mauerzug:['Wall run · Dressed stone arch',{...sampleWall,trim:'stone'}],
 langhaus:['Longhouse · Rubble masonry',{...sampleHouse,crown:'gable'}],
 quellhof:['Spring courtyard · Broken corner',{kind:'house',bond:'mixed',trim:'stone',crown:'broken',roof:'none',height:2.53,
 rock:'gneiss',seed:2847,wear:.91,moss:.68,wet:.21,life:1,block:.34,thickness:.59,
 points:[[-6,3.8,1.43],[-1.3,3.8,2.8],[-1.3,1.29,3.69],[4.3,1.29,2.86],[4.3,-4.29,1.13],[-6,-4.29,3.22]],
 openings:[{kind:'arch',at:2.36,edge:2,width:1.57,height:2.21},{kind:'window',at:3.37,edge:0,width:.62,height:.76,sill:.95},{kind:'door',at:4.7,edge:4,width:1.1,height:1.75}]}]
}
export const kuesten={
 brandungstor:['Dolomite · Sea arch',{formation:'arch',rock:'dolomite',seed:284,height:65,width:58,depth:35,life:.66,wet:.54,light:23,slope:.64,moss:.47,soft:.13}],
 rippen:['Quartzite · Folded ridges',{formation:'fold',rock:'quartzite',seed:1072,height:88,width:77,depth:40,life:.61,wet:.46,light:25,slope:.52,wear:.77,moss:.38}],
 vulkan:['Rhyolite · Lava beds',{formation:'caldera',rock:'rhyolite',seed:791,height:54,width:61,depth:32,life:.23,wet:.34,light:20,slope:.65,moss:.12}],
 riss:['Gneiss · Fractured cape',{rock:'gneiss'}],
 saulen:['Basalt · Column field',{rock:'basalt',height:47,width:41,depth:21,life:.14,light:35,slope:.48,wet:.36,moss:.41}],
 kreide:['Chalk · Turf',{rock:'chalk',height:81,width:76,depth:39,life:.74,light:35,slope:.43,moss:.19}],
 baenke:['Slate · Steep beds',{rock:'slate',height:102,width:72,depth:36,life:.095,light:34,slope:.52,moss:.48}],
 nadeln:['Sandstone · Pillars',{rock:'gohrisch',height:71,width:56,depth:36,life:1,light:29,slope:.49,moss:.69,wet:.32}],
 karst:['Limestone · Overgrown cliff',{rock:'limestone',height:91,width:61,depth:39,life:1,light:36,slope:.81,wear:.69,moss:.83,wet:.49}]
}

