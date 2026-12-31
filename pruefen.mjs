import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
const tests=['agentendaten-test','szenen-test','test','holz-test','traufkante-test','tritt-test','mulde-test','relief-test','tor-test','verfall-test']
const failed=[]
for(const name of tests){
 const result=spawnSync(process.execPath,[name+'.mjs'],{cwd:root,encoding:'utf8',timeout:180000})
 if(result.status!==0){failed.push(name);console.error(name,result.error||result.stderr.slice(0,850))}
 else console.log('OK',name)
}
if(failed.length){process.exitCode=1;console.error('Failed',failed)}

