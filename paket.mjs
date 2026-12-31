// Release contents are explicitly selected. Never zip the working directory.
import {readFileSync as read, writeFileSync as write, mkdirSync, existsSync, lstatSync, renameSync, copyFileSync, constants, readdirSync} from 'node:fs'
import {dirname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {zipSync} from 'three/addons/libs/fflate.module.js'
const root=fileURLToPath(new URL('.',import.meta.url))
process.chdir(root)
const source=process.argv.includes('--source')
const {version}=JSON.parse(read('package.json','utf8'))
const {gallery,previews,maps}=JSON.parse(read('medien.json','utf8'))
const licenses=['LICENSE','THIRD_PARTY.md','THREE-LICENSE.txt','FFLATE-LICENSE.txt','MESHOPT-LICENSE.md','geolo/LICENSE','geolo/SOURCE.md','Steinquellen.json']
const documents=['README.md','Bauplatz.md','Agenten.md','Bauplan.md','Landschaft.md','Bauplatz-Pruefung.md','Eckfahrt.json','Aufwand.json','Eckanschluesse.json','Profile.json',
 'Bauplatz.html','Bauwerk.html','Boden.html','Freiform.html','Steilhang.html','Landschaftslabor.html','Reethof.html','Ruine.html',
 'Studien.html','Ansichten.html','Eckvergleich.html','Werkstattvergleich.html',
 ...['Anger','Mauer','Bogen','Haus','Hofauftrag','Reet','Ruine','Landschaft'].map(v=>'Beispiel-'+v+'.json')]
const common=[...licenses,...documents,...gallery,...previews]
function checkPath(file){
 if(!file||!file.split('/').every(k=>k!=='.'&&k!=='..'&&k&&!k.includes('\\')&&!k.includes(':')))throw Error('Invalid package path '+file)
 const path=resolve(file)
 if(!path.startsWith(root)||!lstatSync(path).isFile())throw Error('Check source file: '+file)
 for(let dir=dirname(path);dir.startsWith(root);dir=dirname(dir)){
  if(lstatSync(dir).isSymbolicLink())throw Error('Links are not allowed in the package.')
 }
 if(!source)return
 if(lstatSync(path).size>=95*1024**2)throw Error('Source file too large: '+file)
 if(/\.(json|mjs|js|rs|md|html|txt|yml)$/.test(file)){
  const s=read(path,'utf8')
  if(/(?:[a-z]:[\\/]Users[\\/]|file:\/\/\/[A-Z]:[\\/]|[A-Z]:[\\/]Anderswelt-|sk-[a-zA-Z0-9_-]{30,}|gh[pousr]_[a-zA-Z0-9]{32,})/i.test(s))throw Error('Check for a local path or secret: '+file)
 }
}
async function code(){
 const entries=['start.mjs','werkzeug.mjs','auftrag.mjs','werkstatt-test.mjs','pruefen.mjs','paket.mjs','build.mjs',
 ...['agentendaten-test','szenen-test','test','holz-test','traufkante-test','tritt-test','mulde-test','relief-test','tor-test','verfall-test'].map(t=>t+'.mjs')]
 const {metafile}=await build({entryPoints:entries,outdir:'unused',bundle:true,format:'esm',platform:'node',write:false,packages:'external',metafile:true,loader:{'.html':'text','.jpg':'dataurl'}})
 return [...Object.keys(metafile.inputs),'.github/workflows/ci.yml','.gitignore','.gitattributes','package.json','package-lock.json','medien.json','readback.rs',...maps]
}
if(existsSync('release')&&lstatSync('release').isSymbolicLink())throw Error('Check output directory.')
mkdirSync('release',{recursive:true})
const dest=resolve('release','StoneTerrainStudio')
if(process.argv.includes('--web')){
 const webRoot=resolve('dist')
 if(existsSync(webRoot)&&lstatSync(webRoot).isSymbolicLink())throw Error('Check web output directory.')
 mkdirSync(webRoot,{recursive:true})
 for(const file of new Set([...common,...maps,'medien.json'])){
  checkPath(file)
  const dst=resolve(webRoot,file)
  if(!dst.startsWith(webRoot+sep))throw Error(file)
  mkdirSync(dirname(dst),{recursive:true})
  copyFileSync(file,dst)
 }
 await import('./build.mjs')
 // Preserve the same deep links in the gallery and in the offline editor.
 write('dist/StoneTerrainStudio.html','<!doctype html><html lang="en"><meta charset="utf-8"><title>Stone &amp; Terrain Studio</title><script>location.replace("./"+location.search+location.hash)</script></html>')
 console.log('Web editor ready in dist/')
}else if(source){
 const files=[...new Set([...common,...await code()])].sort()
 if(existsSync(dest)&&(lstatSync(dest).isSymbolicLink()||readdirSync(dest).length))throw Error('release/StoneTerrainStudio already exists. Use an empty directory for a fresh build.')
 files.forEach(checkPath)
 for(const file of files){
  const dst=resolve(dest,file)
  if(!dst.startsWith(dest+sep))throw Error(file)
  mkdirSync(dirname(dst),{recursive:true})
  copyFileSync(file,dst,constants.COPYFILE_EXCL)
 }
 console.log(files.length+' verified source files in '+dest)
}else{
 await import('./build.mjs')
 const files=[...new Set(['StoneTerrainStudio.html',...common])].sort()
 files.forEach(checkPath)
 const raw=Object.fromEntries(files.map(f=>['StoneTerrainStudio/'+f,[read(f),{level:/\.(jpg|png)$/.test(f)?0:2}]]))
 const out=dest+'-'+version+'-offline.zip',pending=out+'.'+process.pid+'.building'
 write(pending,zipSync(raw),{flag:'wx'})
 renameSync(pending,out)
 console.log(files.length+' files in '+out)
}
