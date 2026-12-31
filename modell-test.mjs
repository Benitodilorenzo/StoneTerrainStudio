import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {fileURLToPath as localPath} from 'node:url'
const root=localPath(new URL('./node_modules/three',import.meta.url)).replaceAll('\\','/')
export async function bundle(contents){
 const result=await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',write:false,alias:{'three/webgpu':root+'/build/three.webgpu.js','three/tsl':root+'/build/three.tsl.js','three/addons':root+'/examples/jsm'}})
 const mod={exports:{}}
 new Function('module','exports','require',result.outputFiles[0].text)(mod,mod.exports,createRequire(import.meta.url))
 return mod.exports
}
