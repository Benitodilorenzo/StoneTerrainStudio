import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write, renameSync, readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
const root=createRequire(import.meta.url).resolve('three').replaceAll('\\','/').replace('/build/three.cjs','')
const web=process.argv.includes('--web')
const {outputFiles,metafile}=await build({entryPoints:['start.mjs'],loader:{'.html':'text','.jpg':'dataurl'},bundle:true,format:'iife',write:false,minify:true,metafile:true,alias:{'three/addons':root+'/examples/jsm','three/webgpu':root+'/build/three.webgpu.js','three/tsl':root+'/build/three.tsl.js','three':root+'/build/three.webgpu.js'}})
if(process.env.FELS_AUDIT)console.log(Object.entries(Object.values(metafile.outputs)[0].inputs).filter(([f])=>/node_modules|geolo|meshopt|vendor/i.test(f)).map(([f,v])=>f+' '+v.bytesInOutput).join('\n'))
// Keep unused study scans out of the self-contained viewer.
const skip=/^(?:marble_cliff_06-Displacement|aerial_rocks_04-nor_gl)/
const media=Object.fromEntries(readdirSync('maps').filter(x=>/\.(hdr|jpg)$/.test(x)&&!skip.test(x)).map(name=>[name, web ? 'maps/'+name : (name.endsWith('.hdr')?'data:application/octet-stream;base64,':'data:image/jpeg;base64,')+read('maps/'+name).toString('base64')]))
const licenses=['THREE-LICENSE.txt','geolo/LICENSE','MESHOPT-LICENSE.md','FFLATE-LICENSE.txt','LICENSE'].map(f=>read(f,'utf8')).join('\n')
const code='<script>const media='+JSON.stringify(media)+'</script><script id="fels-application">'+outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>'
const draft=(web?'dist/':'')+'StoneTerrainStudio.'+process.pid+'.building'
write(draft,read('index.html','utf8').replace('<!--BOOT-->',()=>code+'<!--'+licenses+'\nCC0 materials, ambientCG Moss001 and Poly Haven. See Steinquellen.json for additional provenance. '+Object.keys(media).join(', ')+'-->'))
renameSync(draft,web?'dist/index.html':'StoneTerrainStudio.html')

